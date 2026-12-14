import { SimAdminGuard, SimAuthGuard } from './auth/guards/sim-auth.guard';
import { DirektorController } from './direktor.controller';
import { DirektorDocument } from './direktor.schema';
import { Model } from 'mongoose';
import { compare } from 'bcryptjs';

describe('DirektorController', () => {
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

  it('resets every director password and returns the credentials for export', async () => {
    const direktor = {
      _id: 'director-id',
      email: 'director@example.com',
      fullName: 'Director Name',
      schoolName: 'School',
      phone: '123',
      region: 'Region',
      districtOrCity: 'District',
      createdAt: '2026-01-01',
    };
    const bulkWrite = jest.fn().mockResolvedValue({});
    const direktorModel = {
      find: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([direktor]),
          }),
        }),
      }),
      bulkWrite,
    };
    const controller = new DirektorController(
      direktorModel as unknown as Model<DirektorDocument>,
    );

    const [result] = await controller.resetPasswordsForExport();

    expect(result).toMatchObject({
      id: 'director-id',
      email: 'director@example.com',
      password: expect.any(String),
    });
    expect(result.password).toHaveLength(24);
    expect(bulkWrite).toHaveBeenCalledWith(
      [
        {
          updateOne: {
            filter: { _id: 'director-id' },
            update: { $set: { password: expect.any(String) } },
          },
        },
      ],
      { ordered: true },
    );
    const storedHash = bulkWrite.mock.calls[0][0][0].updateOne.update.$set.password;
    expect(storedHash).not.toBe(result.password);
    await expect(compare(result.password, storedHash)).resolves.toBe(true);
  });
});
