package workflow

// StageSpec represents one stage in a service template or application snapshot.
type StageSpec struct {
	ID       string  `json:"id"`
	OfficeID *string `json:"officeId"`
}

// StageMeta describes a catalog stage's handler and resulting application status.
type StageMeta struct {
	ID      string
	Label   string
	LabelBn string
	Handler string // student | department | office | authority
	Status  string
}

// UnitAssignment represents the department, office, or authority currently holding an application.
type UnitAssignment struct {
	Type string  `json:"type"` // department | office | authority
	ID   *string `json:"id"`
	Name string  `json:"name"`
}

// OfficeRef holds an office id and display name.
type OfficeRef struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// DeptRef holds a department id and display name.
type DeptRef struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// StageCatalog defines all 7 workflow stages in canonical order, mirroring src/constants/workflow.js.
var StageCatalog = []StageMeta{
	{ID: "submission", Label: "Student Submission", LabelBn: "শিক্ষার্থীর আবেদন", Handler: "student", Status: "submitted"},
	{ID: "department_verification", Label: "Department Verification", LabelBn: "বিভাগীয় যাচাই", Handler: "department", Status: "department_review"},
	{ID: "clearance", Label: "Required Clearance", LabelBn: "প্রয়োজনীয় ছাড়পত্র", Handler: "office", Status: "office_review"},
	{ID: "office_processing", Label: "Relevant Office Processing", LabelBn: "সংশ্লিষ্ট অফিসের প্রক্রিয়াকরণ", Handler: "office", Status: "office_review"},
	{ID: "final_approval", Label: "Final Approval", LabelBn: "চূড়ান্ত অনুমোদন", Handler: "authority", Status: "final_approval"},
	{ID: "document_preparation", Label: "Document Preparation", LabelBn: "ডকুমেন্ট প্রস্তুতি", Handler: "office", Status: "approved"},
	{ID: "collection", Label: "Collection", LabelBn: "সংগ্রহ", Handler: "office", Status: "ready_for_collection"},
}

// OfficeRouting maps the first selected service category to the default issuing office.
var OfficeRouting = map[string]string{
	"academic":   "office-exam",
	"student":    "office-registrar",
	"special":    "office-registrar",
	"management": "office-accounts",
}

// StatusLabelMap maps status keys to their exact English display labels (used in notification text).
var StatusLabelMap = map[string]string{
	"draft":                "Draft",
	"submitted":            "Submitted",
	"department_review":    "Department review",
	"office_review":        "Office review",
	"final_approval":       "Final approval",
	"correction_requested": "Correction requested",
	"approved":             "Approved",
	"rejected":             "Rejected",
	"ready_for_collection": "Ready for collection",
	"completed":            "Completed",
}

// StageMetaByID returns the catalog metadata for a stage ID.
func StageMetaByID(id string) (StageMeta, bool) {
	for _, s := range StageCatalog {
		if s.ID == id {
			return s, true
		}
	}
	return StageMeta{}, false
}

// StageStatus returns the application status associated with stageID.
func StageStatus(stageID string) string {
	if m, ok := StageMetaByID(stageID); ok {
		return m.Status
	}
	return ""
}

// StageOrder returns the canonical index of stageID in StageCatalog (-1 if unknown).
func StageOrder(stageID string) int {
	for i, s := range StageCatalog {
		if s.ID == stageID {
			return i
		}
	}
	return -1
}

func st(id string, officeID ...string) StageSpec {
	var oid *string
	if len(officeID) > 0 && officeID[0] != "" {
		v := officeID[0]
		oid = &v
	}
	return StageSpec{ID: id, OfficeID: oid}
}

// DefaultWorkflowFor returns the default stage list for a service category, mirroring src/constants/workflow.js.
func DefaultWorkflowFor(category string) []StageSpec {
	switch category {
	case "academic":
		return []StageSpec{
			st("submission"), st("department_verification"), st("clearance", "office-accounts"),
			st("office_processing"), st("final_approval"), st("document_preparation"), st("collection"),
		}
	case "student":
		return []StageSpec{
			st("submission"), st("department_verification"), st("office_processing"),
			st("document_preparation"), st("collection"),
		}
	case "special":
		return []StageSpec{
			st("submission"), st("department_verification"), st("office_processing"),
			st("final_approval"), st("document_preparation"), st("collection"),
		}
	case "management":
		return []StageSpec{
			st("submission"), st("clearance", "office-accounts"), st("office_processing"),
			st("final_approval"), st("collection"),
		}
	default:
		return []StageSpec{
			st("submission"), st("department_verification"), st("office_processing"), st("collection"),
		}
	}
}

// MergeStages merges several services' stage lists into one ordered list (mirroring src/utils/workflowCore.js).
func MergeStages(lists [][]StageSpec) []StageSpec {
	if len(lists) == 0 {
		return nil
	}
	out := make([]StageSpec, len(lists[0]))
	copy(out, lists[0])

	for _, list := range lists[1:] {
		for _, stage := range list {
			exists := false
			for _, o := range out {
				if o.ID == stage.ID {
					exists = true
					break
				}
			}
			if exists {
				continue
			}
			insertAt := -1
			stageOrd := StageOrder(stage.ID)
			for i, o := range out {
				if StageOrder(o.ID) > stageOrd {
					insertAt = i
					break
				}
			}
			if insertAt == -1 {
				out = append(out, stage)
			} else {
				out = append(out, StageSpec{})
				copy(out[insertAt+1:], out[insertAt:])
				out[insertAt] = stage
			}
		}
	}
	return out
}

// AssignmentFor computes who handles `stage` for an application (mirroring src/utils/workflowCore.js).
func AssignmentFor(stage StageSpec, dept *DeptRef, nextOfficeID *string, offices map[string]OfficeRef) UnitAssignment {
	meta, ok := StageMetaByID(stage.ID)
	if !ok {
		return UnitAssignment{Type: "department", Name: "[Department]"}
	}
	if meta.Handler == "authority" {
		id := "authority"
		return UnitAssignment{Type: "authority", ID: &id, Name: "Final Authority (Super Admin)"}
	}
	if meta.Handler == "office" {
		var targetID string
		if stage.OfficeID != nil && *stage.OfficeID != "" {
			targetID = *stage.OfficeID
		} else if nextOfficeID != nil && *nextOfficeID != "" {
			targetID = *nextOfficeID
		}
		if o, found := offices[targetID]; found {
			id := o.ID
			return UnitAssignment{Type: "office", ID: &id, Name: o.Name}
		}
	}
	if dept != nil {
		id := dept.ID
		return UnitAssignment{Type: "department", ID: &id, Name: dept.Name}
	}
	return UnitAssignment{Type: "department", ID: nil, Name: "[Department]"}
}
