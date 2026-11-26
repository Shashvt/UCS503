export interface IStoredFile {
  id?: string;
  ID?: string;
  sha256Hash?: string;
  SHA256Hash?: string;
  storageKey?: string;
  StorageKey?: string;
  sizeBytes?: number;
  SizeBytes?: number;
  mimeType?: string;
  MimeType?: string;
  scanStatus?: string;
  ScanStatus?: string;
  refCount?: number;
  RefCount?: number;
  createdAt?: string;
  CreatedAt?: string;
}

export interface IFileRecord {
  id?: string;
  ID?: string;
  storedFileId?: string;
  StoredFileID?: string;
  storedFile?: IStoredFile;
  StoredFile?: IStoredFile;
  classroomId?: string;
  ClassroomID?: string;
  assignmentId?: string | null;
  AssignmentID?: string | null;
  userId?: string;
  UserID?: string;
  user?: {
    id?: string;
    ID?: string;
    name?: string;
    Name?: string;
    email?: string;
    Email?: string;
    role?: string;
    Role?: string;
  };
  User?: {
    id?: string;
    ID?: string;
    name?: string;
    Name?: string;
    email?: string;
    Email?: string;
    role?: string;
    Role?: string;
  };
  fileName?: string;
  FileName?: string;
  category?: string;
  Category?: string;
  description?: string;
  Description?: string;
  role?: string;
  Role?: string;
  version?: number;
  Version?: number;
  isActive?: boolean;
  IsActive?: boolean;
  createdAt?: string;
  CreatedAt?: string;
  updatedAt?: string;
  UpdatedAt?: string;
}

export interface IAssignment {
  id?: string;
  ID?: string;
  classroomId?: string;
  ClassroomID?: string;
  userId?: string;
  UserID?: string;
  user?: {
    id?: string;
    ID?: string;
    name?: string;
    Name?: string;
    email?: string;
    Email?: string;
  };
  User?: {
    id?: string;
    ID?: string;
    name?: string;
    Name?: string;
    email?: string;
    Email?: string;
  };
  title?: string;
  Title?: string;
  description?: string;
  Description?: string;
  dueDate?: string;
  DueDate?: string;
  maxScore?: number;
  MaxScore?: number;
  resources?: IFileRecord[];
  Resources?: IFileRecord[];
  createdAt?: string;
  CreatedAt?: string;
  updatedAt?: string;
  UpdatedAt?: string;
}

export interface IAssignmentSubmission {
  id?: string;
  ID?: string;
  assignmentId?: string;
  AssignmentID?: string;
  assignment?: IAssignment;
  Assignment?: IAssignment;
  userId?: string;
  UserID?: string;
  user?: {
    id?: string;
    ID?: string;
    name?: string;
    Name?: string;
    email?: string;
    Email?: string;
  };
  User?: {
    id?: string;
    ID?: string;
    name?: string;
    Name?: string;
    email?: string;
    Email?: string;
  };
  fileRecordId?: string;
  FileRecordID?: string;
  fileRecord?: IFileRecord;
  FileRecord?: IFileRecord;
  submissionNotes?: string;
  SubmissionNotes?: string;
  version?: number;
  Version?: number;
  status?: string; // "submitted", "late", "graded"
  Status?: string;
  submittedAt?: string;
  SubmittedAt?: string;
  updatedAt?: string;
  UpdatedAt?: string;
}

export interface IClassroomDetails {
  id: string;
  name: string;
  stream: string;
  subject: string;
  year: number;
  url: string;
  createdDate: string;
  teacher: {
    id: string;
    name: string;
    email: string;
  };
  isTeacher: boolean;
}

export interface IUploadLimits {
  maxFileSizeBytes: number;
  maxFileSizeMb: number;
  maxSubmissionFileSizeBytes: number;
  maxSubmissionFileSizeMb: number;
  allowedExtensions: string[];
  categories: { id: string; name: string }[];
}
