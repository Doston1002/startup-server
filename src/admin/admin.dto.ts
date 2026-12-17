import { IsEmail, IsNotEmpty, IsString, IsOptional, IsEnum, MinLength, Matches, IsMongoId } from 'class-validator';

export class ApproveInstructorDto {
  @IsNotEmpty()
  @IsMongoId()
  instructorId: string;
}

export class DeleteCourseDto {
  @IsNotEmpty()
  @IsMongoId()
  courseId: string;
}

export class UpdateUserRoleDto {
  @IsNotEmpty()
  @IsMongoId()
  userId: string;

  @IsEnum(['ADMIN', 'INSTRUCTOR', 'USER'])
  role: 'ADMIN' | 'INSTRUCTOR' | 'USER';
}

export class CreateUserDto {
  @IsNotEmpty({ message: 'Email kiritilishi shart' })
  email: string;

  @IsOptional()
  @IsString()
  @MinLength(3, { message: 'Ism kamida 3 ta belgidan iborat bo\'lishi kerak' })
  fullName?: string;

  @IsOptional()
  @IsString()
  @MinLength(8, { message: 'Parol kamida 8 ta belgidan iborat bo\'lishi kerak' })
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
    { message: 'Parol katta harf, kichik harf, raqam va maxsus belgi (@$!%*?&) dan iborat bo\'lishi kerak' }
  )
  password?: string;

  @IsOptional()
  @IsEnum(['ADMIN', 'INSTRUCTOR', 'USER'])
  role?: 'ADMIN' | 'INSTRUCTOR' | 'USER';
}

export class CreateDirektorDto {
  @IsNotEmpty({ message: 'JSHR kiritilishi shart' })
  @Matches(/^\d{14}$/, { message: 'JSHR 14 ta raqamdan iborat bo\'lishi kerak' })
  pin: string;

  @IsNotEmpty({ message: 'Maktab kiritilishi shart' })
  @IsString()
  schoolName: string;

  @IsNotEmpty({ message: 'Viloyat kiritilishi shart' })
  @IsString()
  region: string;

  @IsNotEmpty({ message: 'Tuman/Shahar kiritilishi shart' })
  @IsString()
  districtOrCity: string;
}

export class UpdateUserDto {
  @IsNotEmpty({ message: 'Foydalanuvchi ID kiritilishi shart' })
  @IsMongoId({ message: 'Noto\'g\'ri foydalanuvchi ID' })
  userId: string;

  @IsOptional()
  @IsEmail({}, { message: 'Noto\'g\'ri email format' })
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(3, { message: 'Ism kamida 3 ta belgidan iborat bo\'lishi kerak' })
  fullName?: string;

  @IsOptional()
  @IsString()
  @MinLength(8, { message: 'Parol kamida 8 ta belgidan iborat bo\'lishi kerak' })
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
    { message: 'Parol katta harf, kichik harf, raqam va maxsus belgi (@$!%*?&) dan iborat bo\'lishi kerak' }
  )
  password?: string;

  @IsOptional()
  @IsEnum(['ADMIN', 'INSTRUCTOR', 'USER'])
  role?: 'ADMIN' | 'INSTRUCTOR' | 'USER';
}

export class DeleteUserDto {
  @IsNotEmpty({ message: 'Foydalanuvchi ID kiritilishi shart' })
  @IsMongoId({ message: 'Noto\'g\'ri foydalanuvchi ID' })
  userId: string;
}

export class DirektorActionDto {
  @IsNotEmpty({ message: 'Direktor ID kiritilishi shart' })
  @IsMongoId({ message: 'Noto\'g\'ri direktor ID' })
  direktorId: string;
}

export class BlockUserDto {
  @IsNotEmpty({ message: 'Foydalanuvchi ID kiritilishi shart' })
  @IsMongoId({ message: 'Noto\'g\'ri foydalanuvchi ID' })
  userId: string;
}