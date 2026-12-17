import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import * as SendGrid from '@sendgrid/mail';
import { Model } from 'mongoose';
import { genSalt, hash } from 'bcryptjs';
// import { InjectStripe } from 'nestjs-stripe';
import { Course, CourseDocument } from 'src/course/course.model';
import { Instructor, InstructorDocument } from 'src/instructor/instructor.model';
import { User, UserDocument } from 'src/user/user.model';
import { Direktor, DirektorDocument } from 'src/direktor.schema';
import { Student, StudentDocument } from 'src/student.schema';
// import Stripe from 'stripe';

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(Instructor.name) private instructorModel: Model<InstructorDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Course.name) private courseModel: Model<CourseDocument>,
    @InjectModel(Direktor.name) private direktorModel: Model<DirektorDocument>,
    @InjectModel(Student.name) private studentModel: Model<StudentDocument>,
    // @InjectStripe() private readonly stripeClient: Stripe,
    private readonly configService: ConfigService,
  ) {
    SendGrid.setApiKey(this.configService.get<string>('SEND_GRID_KEY'));
  }

  async getAllInstructors() {
    const instructors = await this.instructorModel.find().populate('author').exec();

    return instructors.map(instructor => this.getSpecificField(instructor));
  }

  async aproveInstructor(instructorId: string) {
    const instructor = await this.instructorModel.findByIdAndUpdate(
      instructorId,
      {
        $set: { approved: true },
      },
      { new: true },
    );

    const user = await this.userModel.findById(instructor.author);

    // const account = await this.stripeClient.accounts.create({
    //   type: 'express',
    //   country: 'US',
    //   email: user.email,
    //   capabilities: {
    //     card_payments: { requested: true },
    //     transfers: { requested: true },
    //   },
    // });

    // const accountLinks = await this.stripeClient.accountLinks.create({
    //   account: account.id,
    //   refresh_url: 'https://uydatalim.uzedu.uz',
    //   return_url: 'https://uydatalim.uzedu.uz',
    //   type: 'account_onboarding',
    // });

    // await this.userModel.findByIdAndUpdate(
    //   instructor.author,
    //   { $set: { role: 'INSTRUCTOR', instructorAccountId: account.id } },
    //   { new: true },
    // );

    const emailData = {
      to: user.email,
      subject: 'Successfully approved',
      from: 'togaevn14@gmail.com',
      html: `
        <p>Hi dear ${user.fullName}, you approved to our platform like Instructor, follow the bellow steps.</p>
				<a href="${1111}">Full finish your instructor account</a>
			`,
    };

    try {
      await SendGrid.send(emailData);
      return 'Success';
    } catch (error: any) {
      // SendGrid xatolarni handle qilish
      console.error('SendGrid Error:', error);
      
      if (error.response) {
        const { statusCode, body } = error.response;
        console.error('SendGrid Error Details:', { statusCode, body });
        
        if (statusCode === 401 || statusCode === 403) {
          // Email xatolik bo'lsa ham, instructor approval muvaffaqiyatli
          console.error('Email xizmati sozlashda xatolik, lekin instructor tasdiqlandi');
        }
      }
      
      // Email xatolik bo'lsa ham, instructor approval muvaffaqiyatli
      console.error('Email yuborishda xatolik:', error?.message || 'Noma\'lum xatolik');
      return 'Success';
    }
  }

  async deleteIntructor(instructorId: string) {
    const instructor = await this.instructorModel.findByIdAndUpdate(
      instructorId,
      {
        $set: { approved: false },
      },
      { new: true },
    );

    await this.userModel.findByIdAndUpdate(
      instructor.author,
      { $set: { role: 'USER' } },
      { new: true },
    );

    return 'Success';
  }

  async getAllUsers(limit: number) {
    const users = await this.userModel.find().limit(limit).sort({ createdAt: -1 }).exec();

    return users.map(user => this.getUserSpecificFiled(user));
  }

  async getUserRoleStats() {
    const [counts, directorCount] = await Promise.all([
      this.userModel.aggregate([
        { $group: { _id: '$role', count: { $sum: 1 } } },
      ]),
      this.direktorModel.countDocuments(),
    ]);
    const userCounts: Record<string, number> = {
      ALL: 0,
      USER: 0,
      INSTRUCTOR: 0,
      DIRECTOR: directorCount,
      ADMIN: 0,
    };

    counts.forEach((item: { _id?: string; count: number }) => {
      const role = String(item._id || 'USER').toUpperCase();
      if (role in userCounts) userCounts[role] += item.count;
    });
    userCounts.ALL =
      userCounts.USER + userCounts.INSTRUCTOR + userCounts.ADMIN + directorCount;

    return userCounts;
  }

  async getUsersByRole(role: string, limit: number) {
    const normalizedRole = role?.toUpperCase();
    if (normalizedRole === 'DIRECTOR') {
      const directors = await this.direktorModel.find().limit(limit).sort({ createdAt: -1 }).exec();
      return directors.map(direktor => ({
        id: String(direktor._id),
        email: direktor.email,
        fullName: direktor.fullName || '',
        role: 'DIRECTOR',
        createdAt: direktor.createdAt,
        isBlocked: false,
      }));
    }

    const query =
      normalizedRole === 'ALL' || !normalizedRole
        ? {}
        : { role: normalizedRole };
    const users = await this.userModel.find(query).limit(limit).sort({ createdAt: -1 }).exec();
    const normalUsers = users.map(user => this.getUserSpecificFiled(user));

    if (normalizedRole !== 'ALL') return normalUsers;

    const directors = await this.direktorModel.find().limit(limit).sort({ createdAt: -1 }).exec();
    const directorUsers = directors.map(direktor => ({
      id: String(direktor._id),
      email: direktor.email,
      fullName: direktor.fullName || '',
      role: 'DIRECTOR',
      createdAt: direktor.createdAt,
      isBlocked: false,
    }));
    return [...normalUsers, ...directorUsers]
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
      .slice(0, limit);
  }

  async getSimStatistics() {
    const [
      studentCount,
      directorCount,
      studentsByRegion,
      studentsByEducationType,
      studentsByAcademicYear,
      directorsByRegion,
    ] = await Promise.all([
      this.studentModel.countDocuments().exec(),
      this.direktorModel.countDocuments().exec(),
      this.studentModel.aggregate([
        { $group: { _id: '$region', count: { $sum: 1 } } },
      ]).exec(),
      this.studentModel.aggregate([
        { $group: { _id: '$educationType', count: { $sum: 1 } } },
      ]).exec(),
      this.studentModel.aggregate([
        { $group: { _id: '$academicYear', count: { $sum: 1 } } },
        { $sort: { _id: -1 } },
      ]).exec(),
      this.direktorModel.aggregate([
        { $group: { _id: '$region', count: { $sum: 1 } } },
      ]).exec(),
    ]);

    return {
      studentCount,
      directorCount,
      studentsByRegion: studentsByRegion.map(item => ({
        name: item._id || 'Noma’lum',
        count: item.count,
      })),
      studentsByEducationType: studentsByEducationType.map(item => ({
        name: item._id,
        count: item.count,
      })),
      studentsByAcademicYear: studentsByAcademicYear.map(item => ({
        name: item._id || 'Noma’lum',
        count: item.count,
      })),
      directorsByRegion: directorsByRegion.map(item => ({
        name: item._id || 'Noma’lum',
        count: item.count,
      })),
    };
  }

  async getSimStudents(limit: number) {
    const students = await this.studentModel
      .find()
      .sort({ createdAt: -1 })
      .limit(Math.min(Math.max(limit, 1), 5000))
      .lean()
      .exec();
    return students.map(student => ({ ...student, id: String(student._id) }));
  }

  async getSimDirektors(limit: number) {
    const directors = await this.direktorModel
      .find()
      .select('-password -passwordEncrypted')
      .sort({ createdAt: -1 })
      .limit(Math.min(Math.max(limit, 1), 5000))
      .lean()
      .exec();
    return directors.map(director => ({
      ...director,
      id: String(director._id),
    }));
  }

  async searchUser(email: string, limit: number) {
    let users: UserDocument[];
    if (email) {
      users = await this.userModel.find({}).exec();
    } else {
      users = await this.userModel.find({}).limit(limit).exec();
    }
    const searchedUser = users.filter(
      user => user.email.toLowerCase().indexOf(email.toLowerCase()) !== -1,
    );

    return searchedUser.map(user => this.getUserSpecificFiled(user));
  }

  async deleteCourse(courseId: string) {
    const courseAuthor = await this.courseModel.findById(courseId);
    await this.instructorModel.findOneAndUpdate(
      { author: courseAuthor.author },
      { $pull: { courses: courseId } },
      { new: true },
    );
    await this.courseModel.findByIdAndRemove(courseId, { new: true }).exec();
    const courses = await this.courseModel.find().exec();
    return courses.map(course => this.getSpecificFieldCourse(course));
  }

  async updateUserRole(userId: string, role: 'ADMIN' | 'INSTRUCTOR' | 'USER') {
    const user = await this.userModel.findByIdAndUpdate(
      userId,
      { $set: { role } },
      { new: true }
    );

    if (!user) {
      throw new Error('User not found');
    }

    return this.getUserSpecificFiled(user);
  }

  async createDirektor(data: {
    pin: string;
    schoolName: string;
    region: string;
    districtOrCity: string;
  }) {
    const email = `${data.pin}@oneid.uz`;
    const existDirektor = await this.direktorModel.findOne({
      $or: [{ pin: data.pin }, { email }],
    });
    if (existDirektor) {
      throw new BadRequestException('Bu email allaqachon mavjud');
    }
    const direktor = await this.direktorModel.create({
      ...data,
      email,
      fullName: '',
      phone: '',
      password: '',
      role: 'direktor',
      createdAt: new Date().toISOString(),
    });

    return {
      id: String(direktor._id),
      email: direktor.email,
      pin: direktor.pin,
      role: direktor.role,
      fullName: direktor.fullName,
      schoolName: direktor.schoolName,
      phone: direktor.phone,
      region: direktor.region,
      districtOrCity: direktor.districtOrCity,
      createdAt: direktor.createdAt,
    };
  }

  async createUser(email: string, fullName?: string, password?: string, role?: 'ADMIN' | 'INSTRUCTOR' | 'USER') {
    const normalizedEmail = /^\d{14}$/.test(email.trim())
      ? `${email.trim()}@oneid.uz`
      : email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new BadRequestException('Noto\'g\'ri email yoki JSHR format');
    }
    const existUser = await this.userModel.findOne({ email: normalizedEmail });
    
    if (existUser) {
      throw new BadRequestException('Email allaqachon mavjud');
    }

    const isOneIdUser = /@oneid\.uz$/i.test(normalizedEmail);
    if (isOneIdUser) {
      const pin = normalizedEmail.slice(0, normalizedEmail.lastIndexOf('@')).trim();
      if (!/^\d{14}$/.test(pin)) {
        throw new BadRequestException('JSHR 14 ta raqamdan iborat bo\'lishi kerak');
      }
    }
    if (!isOneIdUser && (!fullName || !password)) {
      throw new BadRequestException('Full name and password are required');
    }

    let hashedPassword = '';
    if (password) {
      const salt = await genSalt(10);
      hashedPassword = await hash(password, salt);
    }

    const user = await this.userModel.create({
      email: normalizedEmail,
      fullName: fullName || '',
      password: hashedPassword,
      pin: isOneIdUser ? normalizedEmail.slice(0, normalizedEmail.lastIndexOf('@')).trim() : undefined,
      role: role || 'USER',
    });

    return this.getUserSpecificFiled(user);
  }
// sdsfd
  async updateUser(userId: string, email?: string, fullName?: string, password?: string, role?: 'ADMIN' | 'INSTRUCTOR' | 'USER') {
    const updateData: any = {};

    // Email o'zgarganda, boshqa userda mavjud emasligini tekshirish
    if (email) {
      const existUser = await this.userModel.findOne({ 
        email, 
        _id: { $ne: userId } // O'zidan boshqa userlarni tekshirish
      });
      
      if (existUser) {
        throw new BadRequestException('Email already exists');
      }
      
      updateData.email = email;
    }
    
    if (fullName) updateData.fullName = fullName;
    if (role) updateData.role = role;

    if (password) {
      const salt = await genSalt(10);
      updateData.password = await hash(password, salt);
    }

    const user = await this.userModel.findByIdAndUpdate(
      userId,
      { $set: updateData },
      { new: true }
    );

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.getUserSpecificFiled(user);
  }

  async deleteUser(userId: string) {
    const user = await this.userModel.findByIdAndDelete(userId);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return { message: 'User deleted successfully' };
  }

  getSpecificField(instructor: InstructorDocument) {
    return {
      approved: instructor.approved,
      socialMedia: instructor.socialMedia,
      _id: instructor._id,
      author: {
        fullName: instructor.author.fullName,
        email: instructor.author.email,
        job: instructor.author.job,
      },
    };
  }

  async blockUser(userId: string) {
    const user = await this.userModel.findByIdAndUpdate(
      userId,
      { $set: { isBlocked: true } },
      { new: true }
    );

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.getUserSpecificFiled(user);
  }

  async unblockUser(userId: string) {
    const user = await this.userModel.findByIdAndUpdate(
      userId,
      { $set: { isBlocked: false } },
      { new: true }
    );

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.getUserSpecificFiled(user);
  }

  getUserSpecificFiled(user: UserDocument) {
    return {
      email: user.email,
      fullName: user.fullName,
      id: user._id,
      role: user.role,
      createdAt: user.createdAt,
      isBlocked: user.isBlocked || false,
    };
  }

  getSpecificFieldCourse(course: CourseDocument) {
    return {
      title: course.title,
      previewImage: course.previewImage,
      isActive: course.isActive,
      language: course.language,
      _id: course._id,
    };
  }
}