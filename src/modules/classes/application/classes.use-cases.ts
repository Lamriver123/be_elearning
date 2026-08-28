import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { AUTH_CONSTANTS } from '../../../common/constants/auth.constants.js';
import { CLASS_MESSAGES } from '../../../common/constants/messages.constants.js';
import { CLASS_POSTER_STORAGE } from '../domain/class-poster-storage.port.js';
import type { ClassPosterStoragePort } from '../domain/class-poster-storage.port.js';
import { CLASSES_REPOSITORY } from '../domain/classes.repository.js';
import type {
  ClassesRepositoryPort,
  ClassRecord,
} from '../domain/classes.repository.js';
import { MemberStatus } from '../domain/member-status.js';

const TEACHER_ROLE = 'TEACHER';
const STUDENT_ROLE = 'STUDENT';
const INVITABLE_STUDENT_SEARCH_LIMIT = 8;

type CreateClassInput = {
  name: string;
  description?: string;
};

type UpdateClassInput = {
  name?: string;
  description?: string;
};

type ApproveMemberInput = {
  status: MemberStatus;
};

type InviteMemberInput = {
  email: string;
};

@Injectable()
export class ClassesUseCases {
  constructor(
    @Inject(CLASSES_REPOSITORY)
    private readonly classesRepository: ClassesRepositoryPort,
    @Inject(CLASS_POSTER_STORAGE)
    private readonly posterStorage: ClassPosterStoragePort,
  ) {}

  async createClass(
    teacherId: string,
    createClassInput: CreateClassInput,
    posterFile?: Express.Multer.File,
  ) {
    const teacher = await this.classesRepository.findUserById(teacherId);
    if (!teacher || teacher.role !== TEACHER_ROLE) {
      throw new ForbiddenException(CLASS_MESSAGES.TEACHER_ONLY_CREATE);
    }

    const posterUrl = posterFile
      ? await this.posterStorage.uploadPoster(posterFile)
      : undefined;
    const inviteCode = await this.generateUniqueInviteCode();

    const newClass = await this.classesRepository.createClass({
      name: createClassInput.name,
      description: createClassInput.description,
      teacherId,
      inviteCode,
      poster: posterUrl,
    });

    return {
      message: CLASS_MESSAGES.CREATE_SUCCESS,
      class: {
        id: newClass.id,
        name: newClass.name,
        inviteCode: newClass.inviteCode,
        poster: newClass.poster,
      },
    };
  }

  async updateClass(
    teacherId: string,
    classId: string,
    updateClassInput: UpdateClassInput,
    posterFile?: Express.Multer.File,
  ) {
    const classInfo = await this.getOwnedClassOrThrow(
      teacherId,
      classId,
      CLASS_MESSAGES.TEACHER_ONLY_UPDATE,
    );

    const posterUrl = posterFile
      ? await this.posterStorage.uploadPoster(posterFile)
      : (classInfo.poster ?? undefined);

    const updatedClass = await this.classesRepository.updateClass(classId, {
      ...updateClassInput,
      poster: posterUrl,
    });

    return {
      message: CLASS_MESSAGES.UPDATE_SUCCESS,
      class: {
        id: updatedClass.id,
        name: updatedClass.name,
        poster: updatedClass.poster,
      },
    };
  }

  async deleteClass(teacherId: string, classId: string) {
    await this.getOwnedClassOrThrow(
      teacherId,
      classId,
      CLASS_MESSAGES.TEACHER_ONLY_DELETE,
    );
    await this.classesRepository.deleteClass(classId);

    return { message: CLASS_MESSAGES.DELETE_SUCCESS };
  }

  async previewClassByInviteCode(inviteCode: string) {
    const classInfo =
      await this.classesRepository.findClassPreviewByInviteCode(inviteCode);
    if (!classInfo) {
      throw new NotFoundException(CLASS_MESSAGES.NOT_FOUND_CODE);
    }

    return {
      id: classInfo.id,
      name: classInfo.name,
      description: classInfo.description,
      poster: classInfo.poster,
      teacherName: classInfo.teacher?.fullName,
    };
  }

  async joinClass(studentId: string, inviteCode: string) {
    const student = await this.classesRepository.findUserById(studentId);
    if (!student || student.role !== STUDENT_ROLE) {
      throw new ForbiddenException(CLASS_MESSAGES.STUDENT_ONLY_JOIN);
    }

    const classInfo =
      await this.classesRepository.findClassByInviteCode(inviteCode);
    if (!classInfo) {
      throw new NotFoundException(CLASS_MESSAGES.NOT_FOUND_CODE);
    }

    const existingMember =
      await this.classesRepository.findMemberByClassAndStudent(
        classInfo.id,
        studentId,
      );

    if (existingMember) {
      throw new ConflictException(
        `Bạn đã tham gia lớp này (Trạng thái: ${existingMember.status})`,
      );
    }

    await this.classesRepository.createMember({
      classId: classInfo.id,
      studentId,
      status: MemberStatus.PENDING,
    });

    return { message: CLASS_MESSAGES.JOIN_SUCCESS };
  }

  async approveMember(
    teacherId: string,
    classId: string,
    studentId: string,
    approveMemberInput: ApproveMemberInput,
  ) {
    await this.getOwnedClassOrThrow(
      teacherId,
      classId,
      CLASS_MESSAGES.TEACHER_ONLY_APPROVE,
    );

    const member = await this.classesRepository.findMemberByClassAndStudent(
      classId,
      studentId,
    );
    if (!member) {
      throw new NotFoundException(CLASS_MESSAGES.STUDENT_NOT_FOUND_WAITING);
    }

    if (member.status !== MemberStatus.PENDING) {
      throw new BadRequestException(CLASS_MESSAGES.STUDENT_ALREADY_PROCESSED);
    }

    if (
      approveMemberInput.status !== MemberStatus.APPROVED &&
      approveMemberInput.status !== MemberStatus.REJECTED
    ) {
      throw new BadRequestException(CLASS_MESSAGES.INVALID_STATUS);
    }

    if (approveMemberInput.status === MemberStatus.REJECTED) {
      await this.classesRepository.deleteMember(member.id);
    } else {
      await this.classesRepository.updateMemberStatus(
        member.id,
        approveMemberInput.status,
      );
    }

    return {
      message: `Đã ${
        approveMemberInput.status === MemberStatus.APPROVED
          ? 'chấp nhận'
          : 'từ chối'
      } học sinh`,
    };
  }

  async kickMember(teacherId: string, classId: string, studentId: string) {
    await this.getOwnedClassOrThrow(
      teacherId,
      classId,
      CLASS_MESSAGES.TEACHER_ONLY_KICK,
    );

    const member = await this.classesRepository.findMemberByClassAndStudent(
      classId,
      studentId,
    );
    if (!member) {
      throw new NotFoundException(CLASS_MESSAGES.STUDENT_NOT_FOUND);
    }

    await this.classesRepository.deleteMember(member.id);
    return { message: CLASS_MESSAGES.KICK_SUCCESS };
  }

  async inviteMember(
    teacherId: string,
    classId: string,
    inviteMemberInput: InviteMemberInput,
  ) {
    await this.getOwnedClassOrThrow(
      teacherId,
      classId,
      CLASS_MESSAGES.TEACHER_ONLY_INVITE,
    );

    const student = await this.classesRepository.findStudentByEmail(
      inviteMemberInput.email,
    );
    if (!student || student.role !== STUDENT_ROLE) {
      throw new NotFoundException(CLASS_MESSAGES.STUDENT_NOT_FOUND_EMAIL);
    }

    const existingMember =
      await this.classesRepository.findMemberByClassAndStudent(
        classId,
        student.id,
      );
    if (existingMember) {
      throw new ConflictException(
        `Học sinh đã tồn tại trong lớp (Trạng thái: ${existingMember.status})`,
      );
    }

    await this.classesRepository.createMember({
      classId,
      studentId: student.id,
      status: MemberStatus.INVITED,
    });

    return { message: CLASS_MESSAGES.INVITE_SUCCESS };
  }

  async cancelInvitation(
    teacherId: string,
    classId: string,
    studentId: string,
  ) {
    await this.getOwnedClassOrThrow(
      teacherId,
      classId,
      CLASS_MESSAGES.TEACHER_ONLY_INVITE,
    );

    const member = await this.classesRepository.findMemberByClassAndStudent(
      classId,
      studentId,
    );

    if (!member) {
      throw new NotFoundException(CLASS_MESSAGES.INVITE_NOT_FOUND);
    }

    if (member.status !== MemberStatus.INVITED) {
      throw new BadRequestException(CLASS_MESSAGES.INVITE_ALREADY_RESPONDED);
    }

    await this.classesRepository.deleteMember(member.id);
    return { message: CLASS_MESSAGES.INVITE_CANCEL_SUCCESS };
  }

  async acceptInvite(studentId: string, classId: string) {
    const member = await this.classesRepository.findMemberByClassAndStudent(
      classId,
      studentId,
    );

    if (!member || member.status !== MemberStatus.INVITED) {
      throw new NotFoundException(CLASS_MESSAGES.INVITE_NOT_FOUND);
    }

    await this.classesRepository.updateMemberStatus(
      member.id,
      MemberStatus.APPROVED,
    );
    return { message: CLASS_MESSAGES.ACCEPT_INVITE_SUCCESS };
  }

  async getClassesByRole(userId: string, role: string) {
    if (role === TEACHER_ROLE) {
      const classes = await this.classesRepository.listClassesByTeacher(userId);

      return Promise.all(
        classes.map(async (classInfo) => {
          const studentsCount =
            await this.classesRepository.countApprovedMembers(classInfo.id);
          return { ...classInfo, studentsCount };
        }),
      );
    }

    if (role === STUDENT_ROLE) {
      const memberships =
        await this.classesRepository.listMembershipsByStudent(userId);
      return memberships.map((membership) => ({
        ...membership.classInfo,
        teacherName: membership.classInfo?.teacher?.fullName,
        joinedAt: membership.joinedAt,
        memberStatus: membership.status,
      }));
    }

    return [];
  }

  async getClassDetailByRole(userId: string, role: string, classId: string) {
    const classInfo =
      await this.classesRepository.findClassByIdWithTeacher(classId);

    if (!classInfo) {
      throw new NotFoundException(CLASS_MESSAGES.NOT_FOUND);
    }

    if (role === TEACHER_ROLE) {
      if (classInfo.teacher?.id !== userId) {
        throw new ForbiddenException(CLASS_MESSAGES.TEACHER_ONLY_UPDATE);
      }

      const studentsCount = await this.classesRepository.countApprovedMembers(
        classInfo.id,
      );

      return {
        id: classInfo.id,
        name: classInfo.name,
        description: classInfo.description,
        poster: classInfo.poster,
        inviteCode: classInfo.inviteCode,
        status: classInfo.status,
        createdAt: classInfo.createdAt,
        teacherName: classInfo.teacher?.fullName,
        teacherEmail: classInfo.teacher?.email,
        studentsCount,
      };
    }

    if (role === STUDENT_ROLE) {
      const membership =
        await this.classesRepository.findMemberByClassAndStudent(
          classInfo.id,
          userId,
        );

      if (!membership) {
        throw new ForbiddenException(CLASS_MESSAGES.STUDENT_NOT_IN_CLASS);
      }

      const studentsCount = await this.classesRepository.countApprovedMembers(
        classInfo.id,
      );

      return {
        id: classInfo.id,
        name: classInfo.name,
        description: classInfo.description,
        poster: classInfo.poster,
        inviteCode: classInfo.inviteCode,
        status: classInfo.status,
        createdAt: classInfo.createdAt,
        teacherName: classInfo.teacher?.fullName,
        teacherEmail: classInfo.teacher?.email,
        joinedAt: membership.joinedAt,
        memberStatus: membership.status,
        studentsCount,
      };
    }

    throw new ForbiddenException(CLASS_MESSAGES.ROLE_NOT_ALLOWED);
  }

  async getClassMembers(teacherId: string, classId: string) {
    await this.getOwnedClassOrThrow(
      teacherId,
      classId,
      CLASS_MESSAGES.TEACHER_ONLY_UPDATE,
    );

    const members = await this.classesRepository.listMembersByClass(classId);

    return members.map((member) => ({
      id: member.id,
      status: member.status,
      joinedAt: member.joinedAt,
      student: member.student
        ? {
            id: member.student.id,
            fullName: member.student.fullName,
            userName: member.student.userName,
            email: member.student.email,
            phone: member.student.phone,
            avatar: member.student.avatar,
            gender: member.student.gender,
            dateOfBirth: member.student.dateOfBirth,
            address: member.student.address,
            createdAt: member.student.createdAt,
          }
        : null,
    }));
  }

  async searchInvitableStudents(
    teacherId: string,
    classId: string,
    searchQuery?: string,
  ) {
    await this.getOwnedClassOrThrow(
      teacherId,
      classId,
      CLASS_MESSAGES.TEACHER_ONLY_INVITE,
    );

    const query = searchQuery?.trim() ?? '';
    if (query.length < 2) {
      return [];
    }

    const students = await this.classesRepository.searchStudentsNotInClass(
      classId,
      query,
      INVITABLE_STUDENT_SEARCH_LIMIT,
    );

    return students
      .filter((student) => student.role === STUDENT_ROLE)
      .map((student) => ({
        id: student.id,
        fullName: student.fullName,
        userName: student.userName,
        email: student.email,
        avatar: student.avatar,
      }));
  }

  private async getOwnedClassOrThrow(
    teacherId: string,
    classId: string,
    forbiddenMessage: string,
  ): Promise<ClassRecord> {
    const classInfo =
      await this.classesRepository.findClassByIdWithTeacher(classId);

    if (!classInfo) {
      throw new NotFoundException(CLASS_MESSAGES.NOT_FOUND);
    }

    if (classInfo.teacher?.id !== teacherId) {
      throw new ForbiddenException(forbiddenMessage);
    }

    return classInfo;
  }

  private async generateUniqueInviteCode(): Promise<string> {
    let inviteCode = '';
    let isUnique = false;

    while (!isUnique) {
      inviteCode = crypto
        .randomBytes(AUTH_CONSTANTS.INVITE_CODE_BYTES)
        .toString('hex')
        .toUpperCase();
      isUnique = !(await this.classesRepository.inviteCodeExists(inviteCode));
    }

    return inviteCode;
  }
}
