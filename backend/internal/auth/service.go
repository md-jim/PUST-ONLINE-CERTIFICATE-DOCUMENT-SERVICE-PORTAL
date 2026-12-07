package auth

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"strings"
	"time"

	"pust-portal/backend/internal/domain"
)

var bdMobileRe = regexp.MustCompile(`^(\+?88)?01[3-9]\d{8}$`)

// AppError represents a structured HTTP-aware domain error.
type AppError struct {
	Status  int
	Code    string
	Message string
	Fields  map[string]string
}

func (e *AppError) Error() string { return e.Message }

func newAppErr(status int, code, msg string, fields ...map[string]string) *AppError {
	var f map[string]string
	if len(fields) > 0 {
		f = fields[0]
	}
	return &AppError{Status: status, Code: code, Message: msg, Fields: f}
}

// Service handles authentication, token rotation, password resets, and student registration.
type Service struct {
	db        *sql.DB
	jwtSecret string
}

// NewService creates an auth Service.
func NewService(db *sql.DB, jwtSecret string) *Service {
	return &Service{db: db, jwtSecret: jwtSecret}
}

type TokenPair struct {
	AccessToken  string      `json:"accessToken"`
	RefreshToken string      `json:"-"`
	User         domain.User `json:"user"`
}

type StudentLoginInput struct {
	Roll         string `json:"roll"`
	Registration string `json:"registration"`
	Password     string `json:"password"`
}

type StaffLoginInput struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type RegisterInput struct {
	Name         string `json:"name"`
	Roll         string `json:"roll"`
	Registration string `json:"registration"`
	DepartmentID string `json:"departmentId"`
	Degree       string `json:"degree"`
	Session      string `json:"session"`
	FatherName   string `json:"fatherName"`
	MotherName   string `json:"motherName"`
	Email        string `json:"email"`
	Mobile       string `json:"mobile"`
	Password     string `json:"password"`
}

// LoadActiveUser fetches a non-deleted user by ID (used by RequireAuth and /auth/me).
func (s *Service) LoadActiveUser(ctx context.Context, userID string) (domain.User, error) {
	u, _, err := s.queryUser(ctx, `WHERE id = ? AND deleted_at IS NULL`, userID)
	if err != nil {
		return domain.User{}, err
	}
	if !u.Active {
		return domain.User{}, newAppErr(http.StatusUnauthorized, "account_deactivated", "This account has been deactivated.")
	}
	return u, nil
}

// LoginStudent authenticates a student using roll + registration + password.
func (s *Service) LoginStudent(ctx context.Context, in StudentLoginInput, ua, ip string) (TokenPair, error) {
	roll := strings.TrimSpace(in.Roll)
	reg := strings.TrimSpace(in.Registration)
	if roll == "" || reg == "" || in.Password == "" {
		return TokenPair{}, newAppErr(http.StatusUnprocessableEntity, "validation_failed", "Roll number, registration number and password are required.")
	}

	u, passHash, err := s.queryUser(ctx,
		`WHERE role = 'student' AND LOWER(roll) = LOWER(?) AND LOWER(registration) = LOWER(?) AND deleted_at IS NULL`,
		roll, reg,
	)
	if err != nil || !CheckPassword(passHash, in.Password) {
		return TokenPair{}, newAppErr(http.StatusUnauthorized, "invalid_credentials", "Invalid roll number, registration number or password.")
	}
	if !u.Active {
		return TokenPair{}, newAppErr(http.StatusForbidden, "account_deactivated", "This account has been deactivated. Please contact the university office.")
	}
	return s.issueTokens(ctx, u, ua, ip)
}

// LoginStaff authenticates an admin/officer using email + password.
func (s *Service) LoginStaff(ctx context.Context, in StaffLoginInput, ua, ip string) (TokenPair, error) {
	email := strings.TrimSpace(in.Email)
	if email == "" || in.Password == "" {
		return TokenPair{}, newAppErr(http.StatusUnprocessableEntity, "validation_failed", "Email and password are required.")
	}

	u, passHash, err := s.queryUser(ctx,
		`WHERE role IN ('super_admin', 'department_officer', 'office_officer') AND LOWER(email) = LOWER(?) AND deleted_at IS NULL`,
		email,
	)
	if err != nil || !CheckPassword(passHash, in.Password) {
		return TokenPair{}, newAppErr(http.StatusUnauthorized, "invalid_credentials", "Invalid email or password.")
	}
	if !u.Active {
		return TokenPair{}, newAppErr(http.StatusForbidden, "account_deactivated", "This account has been deactivated. Contact a Super Admin.")
	}
	return s.issueTokens(ctx, u, ua, ip)
}

// Refresh rotates a valid refresh token and issues a new access + refresh token pair.
func (s *Service) Refresh(ctx context.Context, refreshPlain, ua, ip string) (TokenPair, error) {
	if strings.TrimSpace(refreshPlain) == "" {
		return TokenPair{}, newAppErr(http.StatusUnauthorized, "missing_refresh_token", "Session expired. Please sign in again.")
	}
	hash := HashToken(refreshPlain)

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return TokenPair{}, err
	}
	defer func() { _ = tx.Rollback() }()

	var tokenID, userID string
	var expiresAt time.Time
	var revokedAt sql.NullTime
	err = tx.QueryRowContext(ctx,
		`SELECT id, user_id, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = ? FOR UPDATE`,
		hash,
	).Scan(&tokenID, &userID, &expiresAt, &revokedAt)
	if errors.Is(err, sql.ErrNoRows) || revokedAt.Valid || time.Now().UTC().After(expiresAt) {
		return TokenPair{}, newAppErr(http.StatusUnauthorized, "invalid_refresh_token", "Session expired. Please sign in again.")
	}
	if err != nil {
		return TokenPair{}, err
	}

	u, err := s.LoadActiveUser(ctx, userID)
	if err != nil {
		return TokenPair{}, err
	}

	now := time.Now().UTC()
	newRefreshPlain, newRefreshHash, err := GenerateOpaqueToken()
	if err != nil {
		return TokenPair{}, err
	}
	newTokenID := MakeID("rt")
	if _, err := tx.ExecContext(ctx,
		`INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, user_agent, ip_address, created_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?)`,
		newTokenID, u.ID, newRefreshHash, now.Add(RefreshTokenTTL), trimPtr(ua, 255), trimPtr(ip, 64), now,
	); err != nil {
		return TokenPair{}, err
	}
	if _, err := tx.ExecContext(ctx,
		`UPDATE refresh_tokens SET revoked_at = ?, replaced_by_token_id = ? WHERE id = ?`,
		now, newTokenID, tokenID,
	); err != nil {
		return TokenPair{}, err
	}

	access, err := SignAccessToken(s.jwtSecret, u.ID, u.Role, now)
	if err != nil {
		return TokenPair{}, err
	}
	if err := tx.Commit(); err != nil {
		return TokenPair{}, err
	}

	return TokenPair{AccessToken: access, RefreshToken: newRefreshPlain, User: u}, nil
}

// Logout revokes the provided refresh token if present.
func (s *Service) Logout(ctx context.Context, refreshPlain string) error {
	if strings.TrimSpace(refreshPlain) == "" {
		return nil
	}
	_, err := s.db.ExecContext(ctx,
		`UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, ?) WHERE token_hash = ?`,
		time.Now().UTC(), HashToken(refreshPlain),
	)
	return err
}

// RequestPasswordReset creates a single-use reset token if the student exists (never discloses existence).
func (s *Service) RequestPasswordReset(ctx context.Context, roll, registration string) error {
	roll = strings.TrimSpace(roll)
	registration = strings.TrimSpace(registration)
	if roll == "" || registration == "" {
		return newAppErr(http.StatusUnprocessableEntity, "validation_failed", "Roll number and registration number are required.")
	}
	u, _, err := s.queryUser(ctx,
		`WHERE role = 'student' AND LOWER(roll) = LOWER(?) AND LOWER(registration) = LOWER(?) AND active = 1 AND deleted_at IS NULL`,
		roll, registration,
	)
	if err != nil {
		// Intentionally succeed silently so callers cannot enumerate student accounts.
		return nil
	}
	_, hash, err := GenerateOpaqueToken()
	if err != nil {
		return err
	}
	now := time.Now().UTC()
	_, err = s.db.ExecContext(ctx,
		`INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)`,
		MakeID("prt"), u.ID, hash, now.Add(ResetTokenTTL), now,
	)
	return err
}

// ConfirmPasswordReset validates a reset token and updates the user's password hash.
func (s *Service) ConfirmPasswordReset(ctx context.Context, tokenPlain, newPassword string) error {
	if strings.TrimSpace(tokenPlain) == "" {
		return newAppErr(http.StatusBadRequest, "invalid_reset_token", "Reset token is invalid or expired.")
	}
	hashStr, err := HashPassword(newPassword)
	if err != nil {
		return newAppErr(http.StatusUnprocessableEntity, "validation_failed", err.Error())
	}

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	var id, userID string
	var expiresAt time.Time
	var usedAt sql.NullTime
	err = tx.QueryRowContext(ctx,
		`SELECT id, user_id, expires_at, used_at FROM password_reset_tokens WHERE token_hash = ? FOR UPDATE`,
		HashToken(tokenPlain),
	).Scan(&id, &userID, &expiresAt, &usedAt)
	if errors.Is(err, sql.ErrNoRows) || usedAt.Valid || time.Now().UTC().After(expiresAt) {
		return newAppErr(http.StatusBadRequest, "invalid_reset_token", "Reset token is invalid or expired.")
	}
	if err != nil {
		return err
	}

	now := time.Now().UTC()
	if _, err := tx.ExecContext(ctx, `UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`, hashStr, now, userID); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `UPDATE password_reset_tokens SET used_at = ? WHERE id = ?`, now, id); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, ?) WHERE user_id = ?`, now, userID); err != nil {
		return err
	}
	return tx.Commit()
}

// RegisterStudent creates an active student account via public registration.
func (s *Service) RegisterStudent(ctx context.Context, in RegisterInput) (domain.User, error) {
	name := strings.TrimSpace(in.Name)
	roll := strings.TrimSpace(in.Roll)
	reg := strings.TrimSpace(in.Registration)
	deptID := strings.TrimSpace(in.DepartmentID)
	degree := strings.TrimSpace(in.Degree)
	session := strings.TrimSpace(in.Session)
	email := strings.TrimSpace(in.Email)
	mobile := strings.TrimSpace(in.Mobile)

	fields := map[string]string{}
	if len(name) < 2 {
		fields["name"] = "Full name is required"
	}
	if roll == "" || len(roll) > 30 {
		fields["roll"] = "Roll number is required"
	}
	if reg == "" || len(reg) > 40 {
		fields["registration"] = "Registration number is required"
	}
	if deptID == "" {
		fields["departmentId"] = "Department is required"
	}
	if degree == "" {
		fields["degree"] = "Degree is required"
	}
	if session == "" {
		fields["session"] = "Session is required"
	}
	if !strings.Contains(email, "@") {
		fields["email"] = "Enter a valid email address"
	}
	if !bdMobileRe.MatchString(mobile) {
		fields["mobile"] = "Enter a valid Bangladeshi mobile number, e.g. 01XXXXXXXXX"
	}
	if len(in.Password) < 6 {
		fields["password"] = "Password must be at least 6 characters"
	}
	if len(fields) > 0 {
		for _, firstMsg := range fields {
			return domain.User{}, newAppErr(http.StatusUnprocessableEntity, "validation_failed", firstMsg, fields)
		}
	}

	var deptExists int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM departments WHERE id = ?`, deptID).Scan(&deptExists); err != nil {
		return domain.User{}, err
	}
	if deptExists == 0 {
		return domain.User{}, newAppErr(http.StatusUnprocessableEntity, "validation_failed", "Choose a valid department.")
	}

	var dupRoll, dupReg, dupEmail int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM users WHERE LOWER(roll) = LOWER(?) AND deleted_at IS NULL`, roll).Scan(&dupRoll); err != nil {
		return domain.User{}, err
	}
	if dupRoll > 0 {
		return domain.User{}, newAppErr(http.StatusConflict, "duplicate_roll", "Another student already has this roll number.")
	}
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM users WHERE LOWER(registration) = LOWER(?) AND deleted_at IS NULL`, reg).Scan(&dupReg); err != nil {
		return domain.User{}, err
	}
	if dupReg > 0 {
		return domain.User{}, newAppErr(http.StatusConflict, "duplicate_registration", "Another student already has this registration number.")
	}
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM users WHERE LOWER(email) = LOWER(?) AND deleted_at IS NULL`, email).Scan(&dupEmail); err != nil {
		return domain.User{}, err
	}
	if dupEmail > 0 {
		return domain.User{}, newAppErr(http.StatusConflict, "duplicate_email", "Another account already uses this email.")
	}

	passHash, err := HashPassword(in.Password)
	if err != nil {
		return domain.User{}, newAppErr(http.StatusUnprocessableEntity, "validation_failed", err.Error())
	}

	id := MakeID("u-student")
	now := time.Now().UTC()
	var fatherPtr, motherPtr *string
	if f := strings.TrimSpace(in.FatherName); f != "" {
		fatherPtr = &f
	}
	if m := strings.TrimSpace(in.MotherName); m != "" {
		motherPtr = &m
	}

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return domain.User{}, err
	}
	defer func() { _ = tx.Rollback() }()

	if _, err := tx.ExecContext(ctx,
		`INSERT INTO users (id, role, name, email, mobile, password_hash, roll, registration, department_id, degree, session, father_name, mother_name, active, created_at, updated_at)
		 VALUES (?, 'student', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
		id, name, email, mobile, passHash, roll, reg, deptID, degree, session, fatherPtr, motherPtr, now, now,
	); err != nil {
		return domain.User{}, fmt.Errorf("insert student: %w", err)
	}

	if _, err := tx.ExecContext(ctx,
		`INSERT INTO audit_logs (at, actor_id, actor_name, actor_role, action, details, entity_type, entity_id)
		 VALUES (?, NULL, 'Public registration', 'student', 'Created student account', ?, 'student', ?)`,
		now, fmt.Sprintf("%s (%s)", name, roll), id,
	); err != nil {
		return domain.User{}, err
	}

	if err := tx.Commit(); err != nil {
		return domain.User{}, err
	}

	return domain.User{
		ID:           id,
		Role:         domain.RoleStudent,
		Name:         name,
		Email:        email,
		Mobile:       &mobile,
		Roll:         &roll,
		Registration: &reg,
		DepartmentID: &deptID,
		Degree:       &degree,
		Session:      &session,
		FatherName:   fatherPtr,
		MotherName:   motherPtr,
		Active:       true,
	}, nil
}

func (s *Service) issueTokens(ctx context.Context, u domain.User, ua, ip string) (TokenPair, error) {
	now := time.Now().UTC()
	access, err := SignAccessToken(s.jwtSecret, u.ID, u.Role, now)
	if err != nil {
		return TokenPair{}, err
	}
	refreshPlain, refreshHash, err := GenerateOpaqueToken()
	if err != nil {
		return TokenPair{}, err
	}
	if _, err := s.db.ExecContext(ctx,
		`INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, user_agent, ip_address, created_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?)`,
		MakeID("rt"), u.ID, refreshHash, now.Add(RefreshTokenTTL), trimPtr(ua, 255), trimPtr(ip, 64), now,
	); err != nil {
		return TokenPair{}, err
	}
	return TokenPair{AccessToken: access, RefreshToken: refreshPlain, User: u}, nil
}

func (s *Service) queryUser(ctx context.Context, where string, args ...any) (domain.User, string, error) {
	q := `SELECT id, role, name, email, mobile, password_hash, roll, registration, department_id, office_id, degree, session, father_name, mother_name, active
	      FROM users ` + where + ` LIMIT 1`
	var u domain.User
	var passHash string
	var mobile, roll, reg, deptID, officeID, degree, sess, father, mother sql.NullString
	var activeInt int
	err := s.db.QueryRowContext(ctx, q, args...).Scan(
		&u.ID, &u.Role, &u.Name, &u.Email, &mobile, &passHash, &roll, &reg, &deptID, &officeID, &degree, &sess, &father, &mother, &activeInt,
	)
	if err != nil {
		return domain.User{}, "", err
	}
	u.Mobile = nullPtr(mobile)
	u.Roll = nullPtr(roll)
	u.Registration = nullPtr(reg)
	u.DepartmentID = nullPtr(deptID)
	u.OfficeID = nullPtr(officeID)
	u.Degree = nullPtr(degree)
	u.Session = nullPtr(sess)
	u.FatherName = nullPtr(father)
	u.MotherName = nullPtr(mother)
	u.Active = activeInt == 1
	return u, passHash, nil
}

func nullPtr(ns sql.NullString) *string {
	if !ns.Valid {
		return nil
	}
	v := ns.String
	return &v
}

func trimPtr(s string, max int) *string {
	s = strings.TrimSpace(s)
	if s == "" {
		return nil
	}
	if len(s) > max {
		s = s[:max]
	}
	return &s
}
