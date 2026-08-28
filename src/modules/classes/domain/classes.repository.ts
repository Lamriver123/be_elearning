import { MemberStatus } from './member-status.js';

export const CLASSES_REPOSITORY = Symbol('CLASSES_REPOSITORY');

export type ClassUserRecord = {
  id: string;
  userName?: string;
  fullName: string;
  email: string;
  phone?: string | null;
  avatar?: string | null;
  gender?: string | null;
  dateOfBirth?: Date | null;
  address?: string | null;
  createdAt?: Date;
  role: string;
};

export type ClassRecord = {
  id: string;
  name: string;
  description?: string | null;
  poster?: string | null;
  inviteCode: string;
  status: string;
  teacher?: ClassUserRecord;
  createdAt?: Date;
};

export type ClassMemberRecord = {
  id: string;
  status: MemberStatus;
  joinedAt: Date;
  classInfo?: ClassRecord;
  student?: ClassUserRecord;
};

export type CreateClassRecordInput = {
  name: string;
  description?: string;
  teacherId: string;
  inviteCode: string;
  poster?: string;
};

export type UpdateClassRecordInput = {
  name?: string;
  description?: string;
  poster?: string;
};

export type CreateClassMemberInput = {
  classId: string;
  studentId: string;
  status: MemberStatus;
};

export interface ClassesRepositoryPort {
  findUserById(userId: string): Promise<ClassUserRecord | null>;
  findStudentByEmail(email: string): Promise<ClassUserRecord | null>;
  findClassByIdWithTeacher(classId: string): Promise<ClassRecord | null>;
  findClassByInviteCode(inviteCode: string): Promise<ClassRecord | null>;
  findClassPreviewByInviteCode(inviteCode: string): Promise<ClassRecord | null>;
  findMemberByClassAndStudent(
    classId: string,
    studentId: string,
  ): Promise<ClassMemberRecord | null>;
  createClass(input: CreateClassRecordInput): Promise<ClassRecord>;
  updateClass(
    classId: string,
    input: UpdateClassRecordInput,
  ): Promise<ClassRecord>;
  deleteClass(classId: string): Promise<void>;
  createMember(input: CreateClassMemberInput): Promise<ClassMemberRecord>;
  updateMemberStatus(memberId: string, status: MemberStatus): Promise<void>;
  deleteMember(memberId: string): Promise<void>;
  listClassesByTeacher(teacherId: string): Promise<ClassRecord[]>;
  listMembershipsByStudent(studentId: string): Promise<ClassMemberRecord[]>;
  listMembersByClass(classId: string): Promise<ClassMemberRecord[]>;
  searchStudentsNotInClass(
    classId: string,
    query: string,
    limit: number,
  ): Promise<ClassUserRecord[]>;
  countApprovedMembers(classId: string): Promise<number>;
  inviteCodeExists(inviteCode: string): Promise<boolean>;
}
