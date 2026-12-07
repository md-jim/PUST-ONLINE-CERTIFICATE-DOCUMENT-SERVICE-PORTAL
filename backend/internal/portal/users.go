package portal

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"pust-portal/backend/internal/auth"
	"pust-portal/backend/internal/domain"
)

func (s *Service) ListStudents(ctx context.Context, actor domain.User) ([]domain.User, error) {
	q := `SELECT id, role, name, email, mobile, roll, registration, department_id, degree, session, father_name, mother_name, active
	      FROM users WHERE role = 'student' AND deleted_at IS NULL`
	var args []any
	if actor.Role == domain.RoleDepartmentOfficer {
		if actor.DepartmentID == nil {
			return []domain.User{}, nil
		}
		q += ` AND department_id = ?`
		args = append(args, *actor.DepartmentID)
	}
	q += ` ORDER BY name`
	rows, err := s.db.QueryContext(ctx, q, args...)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	out := []domain.User{}
	for rows.Next() {
		u, err := scanStudentRow(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, u)
	}
	return out, rows.Err()
}

func (s *Service) GetStudentProfile(ctx context.Context, id string, caller domain.User) (domain.StudentProfile, error) {
	row := s.db.QueryRowContext(ctx,
		`SELECT u.id, u.role, u.name, u.email, u.mobile, u.roll, u.registration, u.department_id, u.degree, u.session, u.father_name, u.mother_name, u.active,
		        COALESCE(d.faculty_id, ''), COALESCE(d.name, '—'), COALESCE(f.name, '—')
		 FROM users u
		 LEFT JOIN departments d ON d.id = u.department_id
		 LEFT JOIN faculties f ON f.id = d.faculty_id
		 WHERE u.id = ? AND u.role = 'student' AND u.deleted_at IS NULL`, id,
	)
	var u domain.User
	var mobile, roll, reg, deptID, degree, sess, father, mother sql.NullString
	var activeInt int
	var facID, deptName, facName string
	err := row.Scan(&u.ID, &u.Role, &u.Name, &u.Email, &mobile, &roll, &reg, &deptID, &degree, &sess, &father, &mother, &activeInt, &facID, &deptName, &facName)
	if errors.Is(err, sql.ErrNoRows) {
		return domain.StudentProfile{}, errResp(http.StatusNotFound, "not_found", "Student record not found.")
	}
	if err != nil {
		return domain.StudentProfile{}, err
	}
	u.Mobile = nullStrPtr(mobile)
	u.Roll = nullStrPtr(roll)
	u.Registration = nullStrPtr(reg)
	u.DepartmentID = nullStrPtr(deptID)
	u.Degree = nullStrPtr(degree)
	u.Session = nullStrPtr(sess)
	u.FatherName = nullStrPtr(father)
	u.MotherName = nullStrPtr(mother)
	u.Active = activeInt == 1

	if caller.Role == domain.RoleStudent && caller.ID != u.ID {
		return domain.StudentProfile{}, errResp(http.StatusForbidden, "forbidden", "You do not have permission to perform this action.")
	}
	if caller.Role == domain.RoleDepartmentOfficer && (caller.DepartmentID == nil || u.DepartmentID == nil || *caller.DepartmentID != *u.DepartmentID) {
		return domain.StudentProfile{}, errResp(http.StatusNotFound, "not_found", "Student record not found.")
	}

	return domain.StudentProfile{
		User:       u,
		FacultyID:  facID,
		Department: deptName,
		Faculty:    facName,
	}, nil
}

type SaveStudentInput struct {
	ID           string  `json:"id"`
	Name         string  `json:"name"`
	Roll         string  `json:"roll"`
	Registration string  `json:"registration"`
	DepartmentID string  `json:"departmentId"`
	Degree       string  `json:"degree"`
	Session      string  `json:"session"`
	FatherName   string  `json:"fatherName"`
	MotherName   string  `json:"motherName"`
	Email        string  `json:"email"`
	Mobile       string  `json:"mobile"`
	Password     string  `json:"password"`
	Active       *bool   `json:"active"`
}

func (s *Service) SaveStudent(ctx context.Context, in SaveStudentInput, actor domain.User) (domain.User, error) {
	name := strings.TrimSpace(in.Name)
	roll := strings.TrimSpace(in.Roll)
	reg := strings.TrimSpace(in.Registration)
	deptID := strings.TrimSpace(in.DepartmentID)
	degree := strings.TrimSpace(in.Degree)
	session := strings.TrimSpace(in.Session)
	email := strings.TrimSpace(in.Email)
	mobile := strings.TrimSpace(in.Mobile)

	if name == "" || roll == "" || reg == "" || deptID == "" || degree == "" || session == "" || email == "" || mobile == "" {
		return domain.User{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "All required student fields must be provided.")
	}

	var deptCnt int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM departments WHERE id = ?`, deptID).Scan(&deptCnt); err != nil {
		return domain.User{}, err
	}
	if deptCnt == 0 {
		return domain.User{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Choose a valid department.")
	}

	var dupRoll, dupReg, dupEmail int
	_ = s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM users WHERE role = 'student' AND id <> ? AND LOWER(roll) = LOWER(?) AND deleted_at IS NULL`, in.ID, roll).Scan(&dupRoll)
	if dupRoll > 0 {
		return domain.User{}, errResp(http.StatusConflict, "duplicate_roll", "Another student already has this roll number.")
	}
	_ = s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM users WHERE role = 'student' AND id <> ? AND LOWER(registration) = LOWER(?) AND deleted_at IS NULL`, in.ID, reg).Scan(&dupReg)
	if dupReg > 0 {
		return domain.User{}, errResp(http.StatusConflict, "duplicate_registration", "Another student already has this registration number.")
	}
	_ = s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM users WHERE id <> ? AND LOWER(email) = LOWER(?) AND deleted_at IS NULL`, in.ID, email).Scan(&dupEmail)
	if dupEmail > 0 {
		return domain.User{}, errResp(http.StatusConflict, "duplicate_email", "Another account already uses this email.")
	}

	active := true
	if in.Active != nil {
		active = *in.Active
	}
	activeInt := 0
	if active {
		activeInt = 1
	}

	father := optTrim(&in.FatherName)
	mother := optTrim(&in.MotherName)
	now := time.Now().UTC()

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return domain.User{}, err
	}
	defer func() { _ = tx.Rollback() }()

	id := strings.TrimSpace(in.ID)
	isEdit := id != ""
	action := "Created student account"
	if isEdit {
		action = "Edited student account"
		var existingHash string
		if err := tx.QueryRowContext(ctx, `SELECT password_hash FROM users WHERE id = ? AND role = 'student' AND deleted_at IS NULL`, id).Scan(&existingHash); err != nil {
			if errors.Is(err, sql.ErrNoRows) {
				return domain.User{}, errResp(http.StatusNotFound, "not_found", "Student not found.")
			}
			return domain.User{}, err
		}
		if strings.TrimSpace(in.Password) != "" {
			h, err := auth.HashPassword(in.Password)
			if err != nil {
				return domain.User{}, errResp(http.StatusUnprocessableEntity, "validation_failed", err.Error())
			}
			existingHash = h
		}
		if _, err := tx.ExecContext(ctx,
			`UPDATE users SET name=?, roll=?, registration=?, department_id=?, degree=?, session=?, father_name=?, mother_name=?, email=?, mobile=?, password_hash=?, active=?, updated_at=? WHERE id=?`,
			name, roll, reg, deptID, degree, session, father, mother, email, mobile, existingHash, activeInt, now, id,
		); err != nil {
			return domain.User{}, err
		}
	} else {
		if strings.TrimSpace(in.Password) == "" {
			return domain.User{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Password must be at least 6 characters")
		}
		h, err := auth.HashPassword(in.Password)
		if err != nil {
			return domain.User{}, errResp(http.StatusUnprocessableEntity, "validation_failed", err.Error())
		}
		id = makeID("u-student")
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO users (id, role, name, email, mobile, password_hash, roll, registration, department_id, degree, session, father_name, mother_name, active, created_at, updated_at)
			 VALUES (?, 'student', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			id, name, email, mobile, h, roll, reg, deptID, degree, session, father, mother, activeInt, now, now,
		); err != nil {
			return domain.User{}, err
		}
	}

	if err := insertAuditTx(ctx, tx, &actor, action, nil, nil, nil, fmt.Sprintf("%s (%s)", name, roll), &domain.EntityRef{Type: "student", ID: id}, now); err != nil {
		return domain.User{}, err
	}
	if err := tx.Commit(); err != nil {
		return domain.User{}, err
	}
	return domain.User{
		ID: id, Role: domain.RoleStudent, Name: name, Email: email, Mobile: &mobile,
		Roll: &roll, Registration: &reg, DepartmentID: &deptID, Degree: &degree, Session: &session,
		FatherName: father, MotherName: mother, Active: active,
	}, nil
}

func (s *Service) SetStudentActive(ctx context.Context, id string, active bool, actor domain.User) error {
	now := time.Now().UTC()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	var name, roll string
	if err := tx.QueryRowContext(ctx, `SELECT name, roll FROM users WHERE id = ? AND role = 'student' AND deleted_at IS NULL`, id).Scan(&name, &roll); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return errResp(http.StatusNotFound, "not_found", "Student not found.")
		}
		return err
	}
	val := 0
	action := "Deactivated student account"
	if active {
		val = 1
		action = "Activated student account"
	}
	if _, err := tx.ExecContext(ctx, `UPDATE users SET active = ?, updated_at = ? WHERE id = ?`, val, now, id); err != nil {
		return err
	}
	if !active {
		_, _ = tx.ExecContext(ctx, `UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, ?) WHERE user_id = ?`, now, id)
	}
	if err := insertAuditTx(ctx, tx, &actor, action, nil, nil, nil, fmt.Sprintf("%s (%s)", name, roll), &domain.EntityRef{Type: "student", ID: id}, now); err != nil {
		return err
	}
	return tx.Commit()
}

func (s *Service) UpdateStudentContact(ctx context.Context, studentID, email, mobile string) (domain.User, error) {
	email = strings.TrimSpace(email)
	mobile = strings.TrimSpace(mobile)
	if !strings.Contains(email, "@") || mobile == "" {
		return domain.User{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Valid email and mobile number are required.")
	}
	var dup int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM users WHERE id <> ? AND LOWER(email) = LOWER(?) AND deleted_at IS NULL`, studentID, email).Scan(&dup); err != nil {
		return domain.User{}, err
	}
	if dup > 0 {
		return domain.User{}, errResp(http.StatusConflict, "duplicate_email", "Another account already uses this email.")
	}
	now := time.Now().UTC()
	res, err := s.db.ExecContext(ctx, `UPDATE users SET email = ?, mobile = ?, updated_at = ? WHERE id = ? AND role = 'student' AND deleted_at IS NULL`, email, mobile, now, studentID)
	if err != nil {
		return domain.User{}, err
	}
	if aff, _ := res.RowsAffected(); aff == 0 {
		return domain.User{}, errResp(http.StatusNotFound, "not_found", "Student record not found.")
	}
	prof, err := s.GetStudentProfile(ctx, studentID, domain.User{ID: studentID, Role: domain.RoleStudent})
	if err != nil {
		return domain.User{}, err
	}
	return prof.User, nil
}

func (s *Service) ListOfficers(ctx context.Context) ([]domain.User, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT id, role, name, email, department_id, office_id, active
		 FROM users WHERE role IN ('super_admin', 'department_officer', 'office_officer') AND deleted_at IS NULL ORDER BY name`,
	)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	out := []domain.User{}
	for rows.Next() {
		var u domain.User
		var deptID, officeID sql.NullString
		var activeInt int
		if err := rows.Scan(&u.ID, &u.Role, &u.Name, &u.Email, &deptID, &officeID, &activeInt); err != nil {
			return nil, err
		}
		u.DepartmentID = nullStrPtr(deptID)
		u.OfficeID = nullStrPtr(officeID)
		u.Active = activeInt == 1
		out = append(out, u)
	}
	return out, rows.Err()
}

func (s *Service) EligibleOfficers(ctx context.Context, unitType, unitID string) ([]domain.User, error) {
	all, err := s.ListOfficers(ctx)
	if err != nil {
		return nil, err
	}
	out := []domain.User{}
	for _, o := range all {
		if !o.Active {
			continue
		}
		if o.Role == domain.RoleSuperAdmin ||
			(unitType == "department" && o.Role == domain.RoleDepartmentOfficer && o.DepartmentID != nil && *o.DepartmentID == unitID) ||
			(unitType == "office" && o.Role == domain.RoleOfficeOfficer && o.OfficeID != nil && *o.OfficeID == unitID) {
			out = append(out, o)
		}
	}
	return out, nil
}

type SaveOfficerInput struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	Email        string `json:"email"`
	Role         string `json:"role"`
	DepartmentID string `json:"departmentId"`
	OfficeID     string `json:"officeId"`
	Password     string `json:"password"`
	Active       *bool  `json:"active"`
}

func (s *Service) SaveOfficer(ctx context.Context, in SaveOfficerInput, actor domain.User) (domain.User, error) {
	name := strings.TrimSpace(in.Name)
	email := strings.ToLower(strings.TrimSpace(in.Email))
	if len([]rune(name)) < 2 || !strings.Contains(email, "@") || !domain.IsAdminRole(in.Role) {
		return domain.User{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Name, valid email and officer role are required.")
	}
	if in.Role == domain.RoleDepartmentOfficer && strings.TrimSpace(in.DepartmentID) == "" {
		return domain.User{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Select a department for a Department Officer.")
	}
	if in.Role == domain.RoleOfficeOfficer && strings.TrimSpace(in.OfficeID) == "" {
		return domain.User{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Select an office for an Office Officer.")
	}

	var dup int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM users WHERE id <> ? AND LOWER(email) = LOWER(?) AND deleted_at IS NULL`, in.ID, email).Scan(&dup); err != nil {
		return domain.User{}, err
	}
	if dup > 0 {
		return domain.User{}, errResp(http.StatusConflict, "duplicate_email", "Another account already uses this email.")
	}

	var deptPtr, officePtr *string
	if in.Role == domain.RoleDepartmentOfficer {
		v := strings.TrimSpace(in.DepartmentID)
		deptPtr = &v
	}
	if in.Role == domain.RoleOfficeOfficer {
		v := strings.TrimSpace(in.OfficeID)
		officePtr = &v
	}

	active := true
	if in.Active != nil {
		active = *in.Active
	}
	activeInt := 0
	if active {
		activeInt = 1
	}

	now := time.Now().UTC()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return domain.User{}, err
	}
	defer func() { _ = tx.Rollback() }()

	id := strings.TrimSpace(in.ID)
	action := "Created officer account"
	if id != "" {
		action = "Edited officer account"
		var existingHash string
		if err := tx.QueryRowContext(ctx, `SELECT password_hash FROM users WHERE id = ? AND role IN ('super_admin','department_officer','office_officer') AND deleted_at IS NULL`, id).Scan(&existingHash); err != nil {
			if errors.Is(err, sql.ErrNoRows) {
				return domain.User{}, errResp(http.StatusNotFound, "not_found", "Officer not found.")
			}
			return domain.User{}, err
		}
		if strings.TrimSpace(in.Password) != "" {
			h, err := auth.HashPassword(in.Password)
			if err != nil {
				return domain.User{}, errResp(http.StatusUnprocessableEntity, "validation_failed", err.Error())
			}
			existingHash = h
		}
		if _, err := tx.ExecContext(ctx,
			`UPDATE users SET name=?, email=?, role=?, department_id=?, office_id=?, password_hash=?, active=?, updated_at=? WHERE id=?`,
			name, email, in.Role, deptPtr, officePtr, existingHash, activeInt, now, id,
		); err != nil {
			return domain.User{}, err
		}
	} else {
		if strings.TrimSpace(in.Password) == "" {
			return domain.User{}, errResp(http.StatusUnprocessableEntity, "validation_failed", "Password must be at least 6 characters")
		}
		h, err := auth.HashPassword(in.Password)
		if err != nil {
			return domain.User{}, errResp(http.StatusUnprocessableEntity, "validation_failed", err.Error())
		}
		id = makeID("u")
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO users (id, role, name, email, password_hash, department_id, office_id, active, created_at, updated_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			id, in.Role, name, email, h, deptPtr, officePtr, activeInt, now, now,
		); err != nil {
			return domain.User{}, err
		}
	}

	if err := insertAuditTx(ctx, tx, &actor, action, nil, nil, nil, fmt.Sprintf("%s (%s)", name, in.Role), &domain.EntityRef{Type: "officer", ID: id}, now); err != nil {
		return domain.User{}, err
	}
	if err := tx.Commit(); err != nil {
		return domain.User{}, err
	}
	return domain.User{ID: id, Role: in.Role, Name: name, Email: email, DepartmentID: deptPtr, OfficeID: officePtr, Active: active}, nil
}

func (s *Service) SetOfficerActive(ctx context.Context, id string, active bool, actor domain.User) error {
	if id == actor.ID && !active {
		return errResp(http.StatusUnprocessableEntity, "cannot_deactivate_self", "You cannot deactivate your own account.")
	}
	now := time.Now().UTC()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	var name string
	if err := tx.QueryRowContext(ctx, `SELECT name FROM users WHERE id = ? AND role IN ('super_admin','department_officer','office_officer') AND deleted_at IS NULL`, id).Scan(&name); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return errResp(http.StatusNotFound, "not_found", "Officer not found.")
		}
		return err
	}
	val := 0
	action := "Deactivated officer account"
	if active {
		val = 1
		action = "Activated officer account"
	}
	if _, err := tx.ExecContext(ctx, `UPDATE users SET active = ?, updated_at = ? WHERE id = ?`, val, now, id); err != nil {
		return err
	}
	if !active {
		_, _ = tx.ExecContext(ctx, `UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, ?) WHERE user_id = ?`, now, id)
	}
	if err := insertAuditTx(ctx, tx, &actor, action, nil, nil, nil, name, &domain.EntityRef{Type: "officer", ID: id}, now); err != nil {
		return err
	}
	return tx.Commit()
}

func scanStudentRow(row scanner) (domain.User, error) {
	var u domain.User
	var mobile, roll, reg, deptID, degree, sess, father, mother sql.NullString
	var activeInt int
	if err := row.Scan(&u.ID, &u.Role, &u.Name, &u.Email, &mobile, &roll, &reg, &deptID, &degree, &sess, &father, &mother, &activeInt); err != nil {
		return domain.User{}, err
	}
	u.Mobile = nullStrPtr(mobile)
	u.Roll = nullStrPtr(roll)
	u.Registration = nullStrPtr(reg)
	u.DepartmentID = nullStrPtr(deptID)
	u.Degree = nullStrPtr(degree)
	u.Session = nullStrPtr(sess)
	u.FatherName = nullStrPtr(father)
	u.MotherName = nullStrPtr(mother)
	u.Active = activeInt == 1
	return u, nil
}

func nullStrPtr(ns sql.NullString) *string {
	if !ns.Valid {
		return nil
	}
	v := ns.String
	return &v
}
