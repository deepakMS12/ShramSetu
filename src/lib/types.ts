// Shapes returned by the backend (/api/v1). Only the fields the panel uses are listed.

export type Role = 'worker' | 'company' | 'admin';

export interface User {
  id: string; name: string | null; email: string | null; phone: string | null; role: Role;
  photoUrl: string | null; isVerified: boolean; hasPassword?: boolean;
}

export interface Session { accessToken: string; refreshToken: string; user: User }

/** rejected: only jobs from the time when admins approved jobs. */
export type JobStatus = 'active' | 'closed' | 'rejected';

export interface Job {
  id: string; title: string;
  company: { id: string; name: string; logoUrl: string | null; isVerified: boolean; industry?: string; about?: string };
  city: string; address: string; pincode: string;
  salaryMin: number | null; salaryMax: number | null; salaryPeriod: string; jobType: string;
  experienceYears: number | null; experienceRange?: string | null; skills: string[]; workingHours: string; description: string; benefits: string[];
  openings: number; isUrgent: boolean; isFeatured: boolean; postedAt: number; applicantCount: number; status: JobStatus;
  /** Closed by an admin: the employer cannot reopen it. */
  closedByAdmin?: boolean;
  branchId: string | null; branchName: string | null; categoryId: string | null; categoryName: string | null;
  rejectionReason?: string | null;
}

export interface AdminStats {
  totalUsers: number; workers: number; companies: number; activeJobs: number; jobsToday: number;
  pendingVerifications: number; openComplaints: number; applicationsToday: number;
}

export interface AdminUser {
  id: string; name: string | null; email: string | null; phone: string | null; role: Role; isBlocked: boolean;
  isVerified: boolean; createdAt: number; appVersion: string | null; lastActiveAt: number | null; modifiedApp: boolean;
}

export interface WorkerRow {
  id: string; name: string; phone: string | null; city: string; skills: string[]; availability: string;
  isVerified: boolean; isBlocked: boolean; isUploaded?: boolean;
}

export interface NameCount { name: string; workers: number }

export interface Verification {
  id: string; userId: string; name: string; subject: 'worker' | 'company'; idType: string | null; idLast4: string | null;
  documentUrl: string | null; submittedAt: number; status: string;
  /** What the server read in the photo. Missing or null when it was not checked. */
  docCheck?: 'matched' | 'mismatch' | 'manual' | null; docDetected?: string | null;
}

export interface Complaint {
  id: string; reporterName: string; subject: string; description: string; status: 'open' | 'in_progress' | 'resolved';
  createdAt: number; kind: string; targetType: string | null; targetId: string | null; issue: string | null;
  reporterPhone: string | null; reporterEmail: string | null; reporterRole: Role; appVersion: string | null;
}

export interface Company {
  id: string; name: string; logoUrl: string | null; industry: string; companySize: string; website: string; about: string;
  gstin: string; address: string; city: string; contactEmail: string; contactPhone: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
}

export interface ClientCompany extends Company {
  branchCount: number; memberCount: number; pendingInvites: number; activeJobs: number; applicants: number;
}

export interface Branch {
  id: string; name: string; city: string; address: string; pincode: string; isHead: boolean;
  memberCount?: number; activeJobs?: number;
}

export type TeamRole = 'owner' | 'branch_manager' | 'recruiter';

export interface TeamMember {
  id: string; userId: string; name: string; phone: string | null; email: string | null;
  role: TeamRole; roleLabel: string; branchId: string | null; branchName: string | null;
}

export interface TeamInvite {
  id: string; name: string; phone: string | null; email: string | null;
  role: TeamRole; roleLabel: string; branchId: string | null; branchName: string | null;
}

export interface Team { members: TeamMember[]; invites: TeamInvite[] }

export type ApplicationStatus = 'applied' | 'under_review' | 'shortlisted' | 'interview_scheduled' | 'selected' | 'rejected' | 'withdrawn';

/** Joining details sent to a selected worker, and the worker's answer. */
export interface Offer {
  id: string; joiningDate: string; contactName: string; contactPhone: string;
  status: 'waiting' | 'interested' | 'not_interested'; sentAt: number; repliedAt: number | null;
}

export type JoiningStatus = Offer['status'] | 'not_sent';
export interface Joining {
  applicationId: string; workerId: string; workerName: string; workerPhone: string | null; jobTitle: string; companyName: string;
  selectedAt: number; offer: Offer | null;
}
export interface JoiningPage { items: Joining[]; total: number; page: number; limit: number; counts: Record<JoiningStatus, number> }

export interface Applicant {
  id: string; jobId: string; jobTitle: string; status: ApplicationStatus; appliedAt: number; updatedAt: number;
  coverNote: string | null; resumeUrl: string | null;
  worker: { id: string; name: string; photoUrl: string | null; skills: string[]; experienceYears: number | null; city: string; isVerified: boolean;
    /** Missing or null until the employer may see them. */
    phone?: string | null; email?: string | null };
  offer?: Offer | null;
}

export interface CompanyStats {
  activeJobs: number; totalApplicants: number; shortlisted: number; interviewsScheduled: number; hired: number;
  applicantsLast7Days: number[];
}

export interface WorkerProfile {
  userId: string; fullName: string; phone: string; email: string; gender: string; dateOfBirth: string;
  photoUrl: string | null; about: string; skills: string[]; languages: string[]; availability: string;
  verificationStatus: string; city: string; idType: string | null; idLast4: string | null;
  experience: { title: string; company: string; viaContractor: boolean; contractorName: string; location: string;
    startYear: number; startMonth: number; endYear: number | null; endMonth: number | null; description: string }[];
  education: { qualification: string; institution: string; year: number | null }[];
}

export interface MyCompany extends Company { myRole: TeamRole; myBranchId: string | null; myBranchName: string | null }
