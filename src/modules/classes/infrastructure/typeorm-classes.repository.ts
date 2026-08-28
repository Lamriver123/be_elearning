import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import { Role } from '../../users/domain/user.enums.js';
import { Class } from '../entities/class.entity.js';
import { ClassMember } from '../entities/class-member.entity.js';
import {
  ClassMemberRecord,
  ClassesRepositoryPort,
  ClassRecord,
  ClassUserRecord,
  CreateClassMemberInput,
  CreateClassRecordInput,
  UpdateClassRecordInput,
} from '../domain/classes.repository.js';
import { MemberStatus } from '../domain/member-status.js';

@Injectable()
export class TypeOrmClassesRepository implements ClassesRepositoryPort {
  constructor(
    @InjectRepository(Class)
    private readonly classesRepository: Repository<Class>,
    @InjectRepository(ClassMember)
    private readonly classMembersRepository: Repository<ClassMember>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async findUserById(userId: string): Promise<ClassUserRecord | null> {
    const user = await this.usersRepository.findOne({ where: { id: userId } });
    return user ? this.toUserRecord(user) : null;
  }

  async findStudentByEmail(email: string): Promise<ClassUserRecord | null> {
    const student = await this.usersRepository.findOne({ where: { email } });
    return student ? this.toUserRecord(student) : null;
  }

  async findClassByIdWithTeacher(classId: string): Promise<ClassRecord | null> {
    const classInfo = await this.classesRepository.findOne({
      where: { id: classId },
      relations: { teacher: true },
    });

    return classInfo ? this.toClassRecord(classInfo) : null;
  }

  async findClassByInviteCode(inviteCode: string): Promise<ClassRecord | null> {
    const classInfo = await this.classesRepository.findOne({
      where: { inviteCode },
    });
    return classInfo ? this.toClassRecord(classInfo) : null;
  }

  async findClassPreviewByInviteCode(
    inviteCode: string,
  ): Promise<ClassRecord | null> {
    const classInfo = await this.classesRepository.findOne({
      where: { inviteCode },
      relations: { teacher: true },
    });

    return classInfo ? this.toClassRecord(classInfo) : null;
  }

  async findMemberByClassAndStudent(
    classId: string,
    studentId: string,
  ): Promise<ClassMemberRecord | null> {
    const member = await this.classMembersRepository.findOne({
      where: { classInfo: { id: classId }, student: { id: studentId } },
      relations: { classInfo: { teacher: true }, student: true },
    });

    return member ? this.toMemberRecord(member) : null;
  }

  async createClass(input: CreateClassRecordInput): Promise<ClassRecord> {
    const teacher = await this.usersRepository.findOne({
      where: { id: input.teacherId },
    });
    if (!teacher) {
      throw new Error('Teacher not found while creating class');
    }

    const classInfo = this.classesRepository.create({
      name: input.name,
      description: input.description,
      teacher,
      inviteCode: input.inviteCode,
      poster: input.poster,
    });

    const savedClass = await this.classesRepository.save(classInfo);
    savedClass.teacher = teacher;

    return this.toClassRecord(savedClass);
  }

  async updateClass(
    classId: string,
    input: UpdateClassRecordInput,
  ): Promise<ClassRecord> {
    const classInfo = await this.classesRepository.findOne({
      where: { id: classId },
      relations: { teacher: true },
    });

    if (!classInfo) {
      throw new Error('Class not found while updating class');
    }

    if (input.name !== undefined) classInfo.name = input.name;
    if (input.description !== undefined)
      classInfo.description = input.description;
    if (input.poster !== undefined) classInfo.poster = input.poster;

    const savedClass = await this.classesRepository.save(classInfo);
    return this.toClassRecord(savedClass);
  }

  async deleteClass(classId: string): Promise<void> {
    const classInfo = await this.classesRepository.findOne({
      where: { id: classId },
    });
    if (classInfo) {
      await this.classesRepository.remove(classInfo);
    }
  }

  async createMember(
    input: CreateClassMemberInput,
  ): Promise<ClassMemberRecord> {
    const [classInfo, student] = await Promise.all([
      this.classesRepository.findOne({ where: { id: input.classId } }),
      this.usersRepository.findOne({ where: { id: input.studentId } }),
    ]);

    if (!classInfo || !student) {
      throw new Error('Class or student not found while creating class member');
    }

    const member = this.classMembersRepository.create({
      classInfo,
      student,
      status: input.status,
    });

    const savedMember = await this.classMembersRepository.save(member);
    savedMember.classInfo = classInfo;
    savedMember.student = student;

    return this.toMemberRecord(savedMember);
  }

  async updateMemberStatus(
    memberId: string,
    status: MemberStatus,
  ): Promise<void> {
    await this.classMembersRepository.update(memberId, { status });
  }

  async deleteMember(memberId: string): Promise<void> {
    const member = await this.classMembersRepository.findOne({
      where: { id: memberId },
    });
    if (member) {
      await this.classMembersRepository.remove(member);
    }
  }

  async listClassesByTeacher(teacherId: string): Promise<ClassRecord[]> {
    const classes = await this.classesRepository.find({
      where: { teacher: { id: teacherId } },
      relations: { teacher: true },
      order: { createdAt: 'DESC' },
    });

    return classes.map((classInfo) => this.toClassRecord(classInfo));
  }

  async listMembershipsByStudent(
    studentId: string,
  ): Promise<ClassMemberRecord[]> {
    const memberships = await this.classMembersRepository.find({
      where: { student: { id: studentId } },
      relations: { classInfo: { teacher: true }, student: true },
      order: { joinedAt: 'DESC' },
    });

    return memberships.map((membership) => this.toMemberRecord(membership));
  }

  async listMembersByClass(classId: string): Promise<ClassMemberRecord[]> {
    const members = await this.classMembersRepository.find({
      where: { classInfo: { id: classId } },
      relations: { classInfo: true, student: true },
      order: { joinedAt: 'DESC' },
    });

    return members.map((member) => this.toMemberRecord(member));
  }

  async searchStudentsNotInClass(
    classId: string,
    query: string,
    limit: number,
  ): Promise<ClassUserRecord[]> {
    const escapedQuery = this.escapeLikePattern(query.toLowerCase());
    const searchTerm = `%${escapedQuery}%`;
    const students = await this.usersRepository
      .createQueryBuilder('student')
      .leftJoin(
        ClassMember,
        'member',
        'member.student_id = student.id AND member.class_id = :classId',
        { classId },
      )
      .where('student.role = :role', { role: Role.STUDENT })
      .andWhere(
        `(LOWER(student.email) LIKE :searchTerm ESCAPE '\\' OR LOWER(student."userName") LIKE :searchTerm ESCAPE '\\')`,
        { searchTerm },
      )
      .andWhere('member.id IS NULL')
      .orderBy('student.fullName', 'ASC')
      .take(limit)
      .getMany();

    return students.map((student) => this.toUserRecord(student));
  }

  private escapeLikePattern(value: string): string {
    return value.replace(/[\\%_]/g, '\\$&');
  }

  async countApprovedMembers(classId: string): Promise<number> {
    return this.classMembersRepository.count({
      where: { classInfo: { id: classId }, status: MemberStatus.APPROVED },
    });
  }

  async inviteCodeExists(inviteCode: string): Promise<boolean> {
    const classInfo = await this.classesRepository.findOne({
      where: { inviteCode },
    });
    return Boolean(classInfo);
  }

  private toUserRecord(user: User): ClassUserRecord {
    return {
      id: user.id,
      userName: user.userName,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      avatar: user.avatar,
      gender: user.gender,
      dateOfBirth: user.dateOfBirth,
      address: user.address,
      createdAt: user.createdAt,
      role: user.role,
    };
  }

  private toClassRecord(classInfo: Class): ClassRecord {
    return {
      id: classInfo.id,
      name: classInfo.name,
      description: classInfo.description,
      poster: classInfo.poster,
      inviteCode: classInfo.inviteCode,
      status: classInfo.status,
      teacher: classInfo.teacher
        ? this.toUserRecord(classInfo.teacher)
        : undefined,
      createdAt: classInfo.createdAt,
    };
  }

  private toMemberRecord(member: ClassMember): ClassMemberRecord {
    return {
      id: member.id,
      status: member.status,
      joinedAt: member.joinedAt,
      classInfo: member.classInfo
        ? this.toClassRecord(member.classInfo)
        : undefined,
      student: member.student ? this.toUserRecord(member.student) : undefined,
    };
  }
}
