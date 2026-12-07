package permissions

import (
	"testing"

	"pust-portal/backend/internal/domain"
	"pust-portal/backend/internal/workflow"
)

func strp(s string) *string { return &s }

func TestCanViewAndActionsParity(t *testing.T) {
	super := domain.User{ID: "u-super-1", Role: domain.RoleSuperAdmin}
	dept1 := domain.User{ID: "u-dept-1", Role: domain.RoleDepartmentOfficer, DepartmentID: strp("dept-1")}
	dept2 := domain.User{ID: "u-dept-2", Role: domain.RoleDepartmentOfficer, DepartmentID: strp("dept-2")}
	acc := domain.User{ID: "u-office-3", Role: domain.RoleOfficeOfficer, OfficeID: strp("office-accounts")}
	student := domain.User{ID: "u-student-1", Role: domain.RoleStudent, DepartmentID: strp("dept-1")}

	app := domain.Application{
		ID:       "APP-0001",
		Status:   "department_review",
		Academic: domain.AcademicSnapshot{DepartmentID: "dept-1"},
		AssignedTo: workflow.UnitAssignment{
			Type: "department", ID: strp("dept-1"), Name: "Department 1",
		},
		Workflow: domain.WorkflowSnapshot{
			Stages: workflow.DefaultWorkflowFor("academic"),
			Index:  1, // department_verification
		},
	}

	if !CanView(super, app) || !CanView(dept1, app) {
		t.Fatal("super and dept1 should view dept-1 app")
	}
	if CanView(dept2, app) || CanView(acc, app) || CanView(student, app) {
		t.Fatal("dept2, acc, student should not view dept-1 app in staff scope")
	}

	// Department officer cannot use generic advance at department_verification; must use deptApprove/recommend
	if Can(dept1, app, "advance") {
		t.Fatal("dept1 should not use generic advance at department_verification")
	}
	if !Can(dept1, app, "deptApprove") || !Can(dept1, app, "verifyAcademic") || !Can(dept1, app, "recommend") {
		t.Fatal("dept1 should be allowed deptApprove, verifyAcademic, recommend")
	}
	if Can(dept1, app, "approve") || Can(dept1, app, "reject") || Can(dept1, app, "payment") {
		t.Fatal("dept1 should not be allowed final approve, reject, or payment")
	}

	// Super admin can advance or approve
	if !Can(super, app, "advance") || !Can(super, app, "approve") {
		t.Fatal("super admin should be allowed advance and approve")
	}
}
