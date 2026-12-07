package workflow

import "testing"

func TestMergeStagesPreservesCanonicalOrder(t *testing.T) {
	// student (5 stages) + management (5 stages with clearance) -> merged 7 stages
	merged := MergeStages([][]StageSpec{
		DefaultWorkflowFor("student"),
		DefaultWorkflowFor("management"),
	})
	want := []string{
		"submission",
		"department_verification",
		"clearance",
		"office_processing",
		"final_approval",
		"document_preparation",
		"collection",
	}
	if len(merged) != len(want) {
		t.Fatalf("expected %d merged stages, got %d: %+v", len(want), len(merged), merged)
	}
	for i, w := range want {
		if merged[i].ID != w {
			t.Fatalf("stage %d: expected %s, got %s", i, w, merged[i].ID)
		}
	}
}

func TestAssignmentForHandlers(t *testing.T) {
	dept := &DeptRef{ID: "dept-1", Name: "Department 1 [placeholder]"}
	nextOff := "office-exam"
	offices := map[string]OfficeRef{
		"office-exam":     {ID: "office-exam", Name: "Controller of Examinations Office [placeholder]"},
		"office-accounts": {ID: "office-accounts", Name: "Accounts Office [placeholder]"},
	}

	// clearance has fixed office-accounts
	asgClearance := AssignmentFor(DefaultWorkflowFor("academic")[2], dept, &nextOff, offices)
	if asgClearance.Type != "office" || *asgClearance.ID != "office-accounts" {
		t.Fatalf("unexpected clearance assignment: %+v", asgClearance)
	}

	// office_processing uses nextOffice when stage officeId is nil
	asgProc := AssignmentFor(DefaultWorkflowFor("academic")[3], dept, &nextOff, offices)
	if asgProc.Type != "office" || *asgProc.ID != "office-exam" {
		t.Fatalf("unexpected office_processing assignment: %+v", asgProc)
	}

	// final_approval uses authority
	asgAuth := AssignmentFor(DefaultWorkflowFor("academic")[4], dept, &nextOff, offices)
	if asgAuth.Type != "authority" || *asgAuth.ID != "authority" {
		t.Fatalf("unexpected final_approval assignment: %+v", asgAuth)
	}

	// submission uses department
	asgSub := AssignmentFor(DefaultWorkflowFor("academic")[0], dept, &nextOff, offices)
	if asgSub.Type != "department" || *asgSub.ID != "dept-1" {
		t.Fatalf("unexpected submission assignment: %+v", asgSub)
	}
}
