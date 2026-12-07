package domain

import "pust-portal/backend/internal/workflow"

const (
	RoleStudent           = "student"
	RoleSuperAdmin        = "super_admin"
	RoleDepartmentOfficer = "department_officer"
	RoleOfficeOfficer     = "office_officer"
)

func IsAdminRole(role string) bool {
	return role == RoleSuperAdmin || role == RoleDepartmentOfficer || role == RoleOfficeOfficer
}

type Faculty struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type Department struct {
	ID        string `json:"id"`
	FacultyID string `json:"facultyId"`
	Name      string `json:"name"`
}

type Office struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type User struct {
	ID           string  `json:"id"`
	Role         string  `json:"role"`
	Name         string  `json:"name"`
	Email        string  `json:"email"`
	Mobile       *string `json:"mobile,omitempty"`
	Roll         *string `json:"roll,omitempty"`
	Registration *string `json:"registration,omitempty"`
	DepartmentID *string `json:"departmentId,omitempty"`
	OfficeID     *string `json:"officeId,omitempty"`
	Degree       *string `json:"degree,omitempty"`
	Session      *string `json:"session,omitempty"`
	FatherName   *string `json:"fatherName,omitempty"`
	MotherName   *string `json:"motherName,omitempty"`
	Active       bool    `json:"active"`
}

type StudentProfile struct {
	User
	FacultyID  string `json:"facultyId"`
	Department string `json:"department"`
	Faculty    string `json:"faculty"`
}

type DocumentService struct {
	Slug              string   `json:"slug"`
	Category          string   `json:"category"`
	En                string   `json:"en"`
	Bn                string   `json:"bn"`
	Description       string   `json:"description"`
	RequiredDocuments []string `json:"requiredDocuments"`
	Fee               *float64 `json:"fee"`
	ProcessingTime    *string  `json:"processingTime"`
	DeliveryMethod    *string  `json:"deliveryMethod"`
	Eligibility       *string  `json:"eligibility"`
	MaxQuantity       int      `json:"maxQuantity"`
	Active            bool     `json:"active"`
}

type ApplicantSnapshot struct {
	FullName     string `json:"fullName"`
	Roll         string `json:"roll"`
	Registration string `json:"registration"`
	FatherName   string `json:"fatherName"`
	MotherName   string `json:"motherName"`
	Mobile       string `json:"mobile"`
	Email        string `json:"email"`
}

type AcademicSnapshot struct {
	FacultyID    string `json:"facultyId"`
	DepartmentID string `json:"departmentId"`
	Degree       string `json:"degree"`
	Session      string `json:"session"`
	ExamYear     string `json:"examYear"`
	PassingYear  string `json:"passingYear"`
}

type ApplicationItem struct {
	ServiceSlug   string   `json:"serviceSlug"`
	ServiceName   string   `json:"serviceName"`
	ServiceNameBn string   `json:"serviceNameBn"`
	Quantity      int      `json:"quantity"`
	UnitFee       *float64 `json:"unitFee"`
}

type ApplicationFile struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Size    int64  `json:"size"`
	Type    string `json:"type"`
	Kind    string `json:"kind"`
	AddedAt string `json:"addedAt"`
}

type MessageAttachment struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Size int64  `json:"size"`
}

type ApplicationMessage struct {
	ID          string              `json:"id"`
	From        string              `json:"from"` // student | office
	OfficeName  string              `json:"officeName,omitempty"`
	SenderName  string              `json:"senderName"`
	Text        string              `json:"text"`
	At          string              `json:"at"`
	Attachments []MessageAttachment `json:"attachments,omitempty"`
}

type ActorRef struct {
	ID   *string `json:"id"`
	Name string  `json:"name"`
	Role *string `json:"role"`
}

type HistoryEntry struct {
	ID         string   `json:"id"`
	Type       string   `json:"type"`
	Internal   bool     `json:"internal"`
	Status     string   `json:"status"`
	PrevStatus *string  `json:"prevStatus,omitempty"`
	At         string   `json:"at"`
	By         string   `json:"by"`
	Actor      ActorRef `json:"actor"`
	UnitID     *string  `json:"unitId"`
	Note       string   `json:"note"`
	Remark     string   `json:"remark"`
}

type VerificationCheck struct {
	OK   bool   `json:"ok"`
	By   string `json:"by"`
	At   string `json:"at"`
	Note string `json:"note"`
}

type VerificationState struct {
	Academic           *VerificationCheck `json:"academic"`
	Clearance          *VerificationCheck `json:"clearance"`
	Documents          *VerificationCheck `json:"documents"`
	DepartmentApproval *VerificationCheck `json:"departmentApproval"`
}

type Recommendation struct {
	Decision string `json:"decision"`
	Note     string `json:"note"`
	By       string `json:"by"`
	Unit     string `json:"unit"`
	At       string `json:"at"`
}

type ProcessingState struct {
	Status    string `json:"status"`
	Note      string `json:"note"`
	UpdatedAt string `json:"updatedAt"`
	By        string `json:"by"`
}

type CollectionState struct {
	Status       string  `json:"status"`
	Instructions *string `json:"instructions"`
	ReadyAt      *string `json:"readyAt,omitempty"`
	CollectedBy  *string `json:"collectedBy,omitempty"`
	CollectedAt  *string `json:"collectedAt,omitempty"`
	UpdatedAt    *string `json:"updatedAt,omitempty"`
}

type PaymentState struct {
	Status        string   `json:"status"`
	Amount        *float64 `json:"amount"`
	Currency      string   `json:"currency"`
	Method        *string  `json:"method"`
	TransactionID *string  `json:"transactionId"`
	UpdatedAt     string   `json:"updatedAt"`
	Note          string   `json:"note"`
}

type ApplicationFlags struct {
	StudentReplied bool `json:"studentReplied"`
}

type WorkflowSnapshot struct {
	Stages []workflow.StageSpec `json:"stages"`
	Index  int                  `json:"index"`
}

type Application struct {
	ID                string                  `json:"id"`
	StudentID         string                  `json:"studentId"`
	Applicant         ApplicantSnapshot       `json:"applicant"`
	Academic          AcademicSnapshot        `json:"academic"`
	Items             []ApplicationItem       `json:"items"`
	Files             []ApplicationFile       `json:"files"`
	Status            string                  `json:"status"`
	CreatedAt         string                  `json:"createdAt"`
	UpdatedAt         string                  `json:"updatedAt"`
	History           []HistoryEntry          `json:"history"`
	Messages          []ApplicationMessage    `json:"messages"`
	Flags             ApplicationFlags        `json:"flags"`
	Verification      VerificationState       `json:"verification"`
	Recommendation    *Recommendation         `json:"recommendation"`
	Processing        *ProcessingState        `json:"processing"`
	Collection        *CollectionState        `json:"collection"`
	ResumeStatus      *string                 `json:"resumeStatus"`
	Payment           PaymentState            `json:"payment"`
	AssignedTo        workflow.UnitAssignment `json:"assignedTo"`
	AssignedOfficerID *string                 `json:"assignedOfficerId"`
	NextOffice        *workflow.OfficeRef     `json:"nextOffice"`
	Workflow          WorkflowSnapshot        `json:"workflow"`
	Version           int                     `json:"version"`
}

type Draft struct {
	Values    map[string]any `json:"values"`
	Step      int            `json:"step"`
	UpdatedAt string         `json:"updatedAt"`
}

type Notification struct {
	ID            string  `json:"id"`
	StudentID     *string `json:"studentId"`
	StaffID       *string `json:"staffId,omitempty"`
	Type          string  `json:"type"`
	Title         string  `json:"title"`
	Message       string  `json:"message"`
	ApplicationID *string `json:"applicationId"`
	CreatedAt     string  `json:"createdAt"`
	Read          bool    `json:"read"`
}

type NoticeAttachment struct {
	Name string `json:"name"`
	Size string `json:"size"`
}

type Notice struct {
	ID         string            `json:"id"`
	Title      string            `json:"title"`
	Date       string            `json:"date"`
	Category   string            `json:"category"`
	Summary    string            `json:"summary"`
	Attachment *NoticeAttachment `json:"attachment"`
	Published  bool              `json:"published"`
}

type ContactSettings struct {
	OfficeName string `json:"officeName"`
	Address    string `json:"address"`
	Phone      string `json:"phone"`
	Email      string `json:"email"`
	Hours      string `json:"hours"`
}

type FileSettings struct {
	MaxSizeMB float64 `json:"maxSizeMB"`
	MaxFiles  int     `json:"maxFiles"`
}

type PortalSettings struct {
	Contact ContactSettings `json:"contact"`
	Files   FileSettings    `json:"files"`
}

type EntityRef struct {
	Type string `json:"type"`
	ID   string `json:"id"`
}

type AuditLog struct {
	ID            int64      `json:"id"`
	At            string     `json:"at"`
	Actor         ActorRef   `json:"actor"`
	Action        string     `json:"action"`
	ApplicationID *string    `json:"applicationId"`
	PrevStatus    *string    `json:"prevStatus"`
	NewStatus     *string    `json:"newStatus"`
	Details       string     `json:"details"`
	Entity        *EntityRef `json:"entity,omitempty"`
}
