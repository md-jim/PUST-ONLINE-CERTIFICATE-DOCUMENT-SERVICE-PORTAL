package permissions

import "pust-portal/backend/internal/domain"

// IsOpen reports whether an application is not in a terminal status.
func IsOpen(app domain.Application) bool {
	return app.Status != "rejected" && app.Status != "completed"
}

// CanView mirrors src/services/permissions.js scopeApps/canView for staff roles.
func CanView(user domain.User, app domain.Application) bool {
	switch user.Role {
	case domain.RoleSuperAdmin:
		return true
	case domain.RoleDepartmentOfficer:
		return user.DepartmentID != nil && *user.DepartmentID == app.Academic.DepartmentID
	case domain.RoleOfficeOfficer:
		if user.OfficeID == nil {
			return false
		}
		if app.AssignedTo.Type == "office" && app.AssignedTo.ID != nil && *app.AssignedTo.ID == *user.OfficeID {
			return true
		}
		for _, h := range app.History {
			if h.UnitID != nil && *h.UnitID == *user.OfficeID {
				return true
			}
		}
		return false
	default:
		return false
	}
}

// WithMyUnit mirrors src/services/permissions.js withMyUnit.
func WithMyUnit(user domain.User, app domain.Application) bool {
	switch user.Role {
	case domain.RoleSuperAdmin:
		return true
	case domain.RoleDepartmentOfficer:
		return user.DepartmentID != nil && app.AssignedTo.Type == "department" && app.AssignedTo.ID != nil && *app.AssignedTo.ID == *user.DepartmentID
	case domain.RoleOfficeOfficer:
		return user.OfficeID != nil && app.AssignedTo.Type == "office" && app.AssignedTo.ID != nil && *app.AssignedTo.ID == *user.OfficeID
	default:
		return false
	}
}

// Can mirrors src/services/permissions.js can(user, app, action) verbatim.
func Can(user domain.User, app domain.Application, action string) bool {
	if user.ID == "" || app.ID == "" || !CanView(user, app) {
		return false
	}
	open := IsOpen(app)
	mine := WithMyUnit(user, app)
	stage := ""
	if app.Workflow.Index >= 0 && app.Workflow.Index < len(app.Workflow.Stages) {
		stage = app.Workflow.Stages[app.Workflow.Index].ID
	}
	waiting := app.Status == "correction_requested"
	isSuper := user.Role == domain.RoleSuperAdmin
	isDept := user.Role == domain.RoleDepartmentOfficer
	isOffice := user.Role == domain.RoleOfficeOfficer

	switch action {
	case "remark":
		return true
	case "message":
		return open
	case "ackReply":
		return app.Flags.StudentReplied
	case "assign":
		return open && mine
	case "correction":
		return open && mine && !waiting
	case "forward":
		return open && mine
	case "verifyAcademic":
		return open && mine && !waiting && (isDept || isSuper) && stage == "department_verification"
	case "clearance":
		return open && mine && !waiting && (isOffice || isSuper) && stage == "clearance"
	case "payment":
		return isSuper || isOffice
	case "advance":
		return open && mine && !waiting && !(stage == "final_approval" && !isSuper) && !(isDept && stage == "department_verification")
	case "deptApprove", "recommend":
		return open && mine && !waiting && (isDept || isSuper) && stage == "department_verification"
	case "verifyDocuments":
		return open && mine && !waiting && (isOffice || isSuper) && (stage == "clearance" || stage == "office_processing")
	case "processing":
		return open && mine && !waiting && (isOffice || isSuper) && (stage == "office_processing" || stage == "document_preparation" || stage == "collection")
	case "collectionInfo":
		return open && mine && !waiting && (isOffice || isSuper) && (stage == "document_preparation" || stage == "collection")
	case "progress":
		return open && mine && !waiting
	case "approve":
		return isSuper && open && app.Status != "approved" && app.Status != "ready_for_collection"
	case "reject":
		return isSuper && open
	case "updateStatus":
		return isSuper
	default:
		return false
	}
}
