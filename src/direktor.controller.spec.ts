import { SimAdminGuard, SimAuthGuard } from './auth/guards/sim-auth.guard';
import { DirektorController } from './direktor.controller';
import { Direktor, DirektorDocument } from './direktor.schema';
import { Model } from 'mongoose';
import { compare } from 'bcryptjs';
import {
  decryptDirektorPassword,
  encryptDirektorPassword,
  getDirektorPasswordEncryptionSecret,
} from './utils/direktor-password-crypto';

describe('DirektorController', () => {
  it('uses the configured JWT secret when no separate encryption key is set', () => {
    const originalEncryptionKey = process.env.DIREKTOR_PASSWORD_ENCRYPTION_KEY;
    const originalJwtSecret = process.env.JWT_SECRET;
    const originalLegacyJwtSecret = process.env.SECRET_JWT;
    const jwtSecret = 'test-jwt-secret-with-at-least-sixteen-bytes';
    delete process.env.DIREKTOR_PASSWORD_ENCRYPTION_KEY;
    process.env.JWT_SECRET = jwtSecret;
    delete process.env.SECRET_JWT;

    try {
      expect(getDirektorPasswordEncryptionSecret()).toBe(jwtSecret);
    } finally {
      if (originalEncryptionKey === undefined) {
        delete process.env.DIREKTOR_PASSWORD_ENCRYPTION_KEY;
      } else {
        process.env.DIREKTOR_PASSWORD_ENCRYPTION_KEY = originalEncryptionKey;
      }
      if (originalJwtSecret === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = originalJwtSecret;
      }
      if (originalLegacyJwtSecret === undefined) {
        delete process.env.SECRET_JWT;
      } else {
        process.env.SECRET_JWT = originalLegacyJwtSecret;
      }
    }
  });

  it('requires authenticated admin access and omits passwords from list responses', async () => {
    const direktorModel = {
      find: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue([
          {
            _id: 'director-id',
            email: 'director@example.com',
            password: 'stored-hash',
            role: 'direktor',
            fullName: 'Director Name',
            schoolName: 'School',
            phone: '123',
            region: 'Region',
            districtOrCity: 'District',
            createdAt: '2026-01-01',
          },
        ]),
      }),
    };
    const controller = new DirektorController(
      direktorModel as unknown as Model<DirektorDocument>,
    );

    expect(Reflect.getMetadata('__guards__', DirektorController)).toEqual([
      SimAuthGuard,
      SimAdminGuard,
    ]);

    const result = await controller.findAll();
    expect(result).toEqual([
      {
        id: 'director-id',
        email: 'director@example.com',
        role: 'direktor',
        fullName: 'Director Name',
        schoolName: 'School',
        phone: '123',
        region: 'Region',
        districtOrCity: 'District',
        createdAt: '2026-01-01',
      },
    ]);
    expect(result[0]).not.toHaveProperty('password');
  });

  it('exports stored passwords without changing them', async () => {
    const secret = 'test-director-password-encryption-key-with-at-least-32-bytes';
    const originalSecret = process.env.DIREKTOR_PASSWORD_ENCRYPTION_KEY;
    process.env.DIREKTOR_PASSWORD_ENCRYPTION_KEY = secret;
    const direktor = {
      _id: 'director-id',
      email: 'director@example.com',
      fullName: 'Director Name',
      schoolName: 'School',
      phone: '123',
      region: 'Region',
      districtOrCity: 'District',
      createdAt: '2026-01-01',
      passwordEncrypted: encryptDirektorPassword('original-password', secret),
    };
    const direktorModel = {
      find: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([direktor]),
          }),
        }),
      }),
    };
    const controller = new DirektorController(
      direktorModel as unknown as Model<DirektorDocument>,
    );

    try {
      const [result] = await controller.findCredentialsForExport();

      expect(result).toMatchObject({
        id: 'director-id',
        email: 'director@example.com',
        password: 'original-password',
      });
      expect(direktorModel.find().select).toHaveBeenCalledWith(
        '_id email fullName schoolName phone region districtOrCity createdAt +password +passwordEncrypted',
      );
    } finally {
      if (originalSecret === undefined) {
        delete process.env.DIREKTOR_PASSWORD_ENCRYPTION_KEY;
      } else {
        process.env.DIREKTOR_PASSWORD_ENCRYPTION_KEY = originalSecret;
      }
    }
  });

  it('exports a legacy plaintext password without modifying it', async () => {
    const direktorModel = {
      find: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([
              {
                _id: 'legacy-director-id',
                email: 'legacy@example.com',
                password: 'legacy-plain-password',
              },
            ]),
          }),
        }),
      }),
    };
    const controller = new DirektorController(
      direktorModel as unknown as Model<DirektorDocument>,
    );

    const [result] = await controller.findCredentialsForExport();

    expect(result.password).toBe('legacy-plain-password');
  });

  it('hashes the added password and stores a reversible encrypted copy for export', async () => {
    const secret = 'test-director-password-encryption-key-with-at-least-32-bytes';
    const originalSecret = process.env.DIREKTOR_PASSWORD_ENCRYPTION_KEY;
    process.env.DIREKTOR_PASSWORD_ENCRYPTION_KEY = secret;
    let savedPayload: Partial<Direktor> | undefined;
    const modelConstructor = jest.fn().mockImplementation((payload: Partial<Direktor>) => {
      savedPayload = payload;
      return {
        save: jest.fn().mockResolvedValue({ ...payload, _id: 'director-id' }),
      };
    });
    const controller = new DirektorController(
      modelConstructor as unknown as Model<DirektorDocument>,
    );

    try {
      const result = await controller.create({
        email: 'director@example.com',
        password: 'original-password',
        fullName: 'Director Name',
        schoolName: 'School',
        phone: '123',
        region: 'Region',
        districtOrCity: 'District',
      });

      if (!savedPayload?.password || !savedPayload.passwordEncrypted) {
        throw new Error('Direktor paroli saqlanmadi');
      }
      await expect(compare('original-password', savedPayload.password)).resolves.toBe(true);
      expect(decryptDirektorPassword(savedPayload.passwordEncrypted, secret)).toBe(
        'original-password',
      );
      expect(result).not.toHaveProperty('password');
      expect(result).not.toHaveProperty('passwordEncrypted');
    } finally {
      if (originalSecret === undefined) {
        delete process.env.DIREKTOR_PASSWORD_ENCRYPTION_KEY;
      } else {
        process.env.DIREKTOR_PASSWORD_ENCRYPTION_KEY = originalSecret;
      }
    }
  });
});
