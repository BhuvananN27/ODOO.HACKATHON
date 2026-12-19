package httpapi

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"dharti-agri-rentals/backend/internal/auth"
	"dharti-agri-rentals/backend/internal/config"
	"dharti-agri-rentals/backend/internal/domain"
	"dharti-agri-rentals/backend/internal/service"
	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Server struct {
	pool   *pgxpool.Pool
	cfg    config.Config
	router *chi.Mux
}

func NewServer(pool *pgxpool.Pool, cfg config.Config) *Server {
	_ = os.MkdirAll(cfg.UploadDir, 0o755)
	s := &Server{pool: pool, cfg: cfg}
	s.router = s.buildRouter()
	return s
}

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	s.router.ServeHTTP(w, r)
}

func (s *Server) buildRouter() *chi.Mux {
	r := chi.NewRouter()
	r.Use(middleware.Recoverer)
	r.Use(middleware.RealIP)
	r.Use(s.requestIDMiddleware)
	r.Use(s.corsMiddleware)

	r.Get("/api/health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{"status": "ok", "time": time.Now().UTC()})
	})

	// Static uploads serving — directory listing disabled (C5)
	r.Get("/uploads/{filename}", s.handleServeUpload)

	// Public auth & strictly signed farmer link endpoints (C5)
	r.Post("/api/auth/login", s.handleLogin)
	r.Get("/api/public/bill/{id}", s.handlePublicBill)
	r.Get("/api/public/queue/{requestId}", s.handlePublicQueue)
	r.Get("/api/public/confirm/{jobId}", s.handlePublicConfirmView)
	r.Post("/api/public/confirm/{jobId}", s.handlePublicConfirmAction)

	// Authenticated routes with strict RBAC groups (C4)
	r.Group(func(pr chi.Router) {
		pr.Use(auth.Middleware(s.cfg.JWTSecret))
		pr.Use(s.requireActiveUser)

		pr.Get("/api/me", s.handleMe)
		pr.Get("/api/meta", s.handleMeta)
		pr.Post("/api/uploads", s.handleUpload)

		// Operator-accessible field routes (ownership enforced in handlers via C4)
		pr.Get("/api/operators/me/jobs", s.handleMyJobs)
		pr.Get("/api/operators/me/hours", s.handleMyHours)
		pr.Post("/api/jobs/{id}/start", s.handleStartJob)
		pr.Post("/api/jobs/{id}/end", s.handleEndJob)
		pr.Post("/api/jobs/{id}/events", s.handleAddJobEvent)
		pr.Post("/api/jobs/{id}/confirm", s.handleConfirmJob)
		pr.Post("/api/jobs/{id}/dispute", s.handleDisputeJob)
		pr.Get("/api/jobs/{id}/confirm-link", s.handleGetConfirmLink)
		pr.Post("/api/machines/{id}/diesel", s.handleAddDiesel)
		pr.Post("/api/machines/{id}/breakdown", s.handleReportBreakdown)

		// Mechanic + Office fleet routes
		pr.With(auth.RequireRoles(domain.RoleOwner, domain.RoleManager, domain.RoleMechanic)).Group(func(mr chi.Router) {
			mr.Get("/api/machines", s.handleListMachines)
			mr.Get("/api/machines/{id}/diesel", s.handleListDiesel)
			mr.Patch("/api/machines/{id}/status", s.handleUpdateMachineStatus)
			mr.Post("/api/machines/{id}/service", s.handleLogService)
			mr.Get("/api/breakdowns", s.handleListBreakdowns)
			mr.Get("/api/spares", s.handleListSpares)
		})

		// Office Console routes (Owner & Manager)
		pr.With(auth.RequireRoles(domain.RoleOwner, domain.RoleManager)).Group(func(or chi.Router) {
			// Farmers, Fields, Groups
			or.Get("/api/farmers", s.handleListFarmers)
			or.Post("/api/farmers", s.handleCreateFarmer)
			or.Get("/api/farmers/{id}", s.handleGetFarmer)
			or.Get("/api/farmers/{id}/ledger", s.handleFarmerLedger)
			or.Post("/api/farmers/{id}/fields", s.handleCreateField)
			or.Patch("/api/fields/{id}", s.handleUpdateField)
			or.Get("/api/groups", s.handleListGroups)
			or.Post("/api/groups", s.handleCreateGroup)
			or.Post("/api/groups/{id}/members", s.handleAddGroupMember)

			// Intake Inbox & Requests
			or.Get("/api/inbox", s.handleListInbox)
			or.Post("/api/inbox", s.handleCreateInbox)
			or.Post("/api/inbox/{id}/callback", s.handleInboxCallback)
			or.Post("/api/inbox/{id}/convert", s.handleConvertInbox)
			or.Post("/api/inbox/{id}/close", s.handleCloseInbox)

			or.Get("/api/requests", s.handleListRequests)
			or.Post("/api/requests", s.handleCreateRequest)
			or.Patch("/api/requests/{id}", s.handleUpdateRequest)

			// Fair Queue
			or.Get("/api/queue", s.handleGetQueue)
			or.Post("/api/queue/{id}/override", s.handleQueueOverride)

			// Scheduling & Jobs
			or.Get("/api/schedule", s.handleGetSchedule)
			or.Post("/api/requests/{id}/suggest", s.handleSuggestSlots)
			or.Post("/api/jobs", s.handleAssignJob)
			or.Get("/api/jobs", s.handleListJobs)
			or.Get("/api/jobs/{id}", s.handleGetJob)
			or.Post("/api/jobs/{id}/reschedule", s.handleRescheduleJob)
			or.Post("/api/jobs/{id}/cancel", s.handleCancelJob)
			or.Post("/api/jobs/{id}/resolve", s.handleResolveJob)

			// Seasonal Follow-ups
			or.Get("/api/followups", s.handleListFollowups)
			or.Post("/api/followups/{id}/convert", s.handleConvertFollowup)

			// Small Tools Rental
			or.Get("/api/tools", s.handleListTools)
			or.Get("/api/tool-rentals", s.handleListToolRentals)
			or.Get("/api/tool-rentals/overdue", s.handleListOverdueTools)
			or.Post("/api/tools/{id}/checkout", s.handleCheckoutTool)
			or.Post("/api/tool-rentals/{id}/checkin", s.handleCheckinTool)

			// Billing, Payments, Promises
			or.Get("/api/bills", s.handleListBills)
			or.Post("/api/jobs/{id}/bill", s.handleGenerateBill)
			or.Get("/api/bills/{id}", s.handleGetBill)
			or.Get("/api/bills/{id}/link", s.handleGetBillLink)
			or.Post("/api/bills/{id}/adjust", s.handleAdjustBill)
			or.Get("/api/payments", s.handleListPayments)
			or.Post("/api/payments", s.handleRecordPayment)
			or.Post("/api/payments/{id}/reverse", s.handleReversePayment)
			or.Get("/api/promises", s.handleListPromises)
			or.Post("/api/promises", s.handleCreatePromise)
			or.Post("/api/reminders/send", s.handleSendPaymentReminders)

			// Reports & Notifications
			or.Get("/api/reports/dashboard", s.handleDashboard)
			or.Get("/api/reports/machines", s.handleReportMachines)
			or.Get("/api/reports/receivables", s.handleReportReceivables)
			or.Get("/api/reports/overrides", s.handleReportOverrides)
			or.Get("/api/reports/reconcile", s.handleReconcile)
			or.Get("/api/notifications", s.handleListNotifications)
			or.Get("/api/config", s.handleGetConfig)
			or.Get("/api/audit", s.handleListAudit)
			or.Get("/api/users", s.handleListUsers)
		})

		// Owner-only sensitive configuration mutation (C4)
		pr.With(auth.RequireRoles(domain.RoleOwner)).Patch("/api/config", s.handleUpdateConfig)
	})

	return r
}

func (s *Server) requestIDMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var b [8]byte
		_, _ = rand.Read(b[:])
		id := hex.EncodeToString(b[:])
		w.Header().Set("X-Request-ID", id)
		next.ServeHTTP(w, r)
	})
}

func (s *Server) corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin == "" {
			origin = s.cfg.CORSOrigin
		}
		if s.cfg.CORSOrigin == "*" || strings.Contains(s.cfg.CORSOrigin, origin) {
			w.Header().Set("Access-Control-Allow-Origin", origin)
		} else {
			w.Header().Set("Access-Control-Allow-Origin", "*")
		}
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeErr(w http.ResponseWriter, status int, code, msg string, details any) {
	writeJSON(w, status, domain.APIError{Code: code, Message: msg, Details: details})
}

func (s *Server) requireActiveUser(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		c := auth.FromContext(r.Context())
		if c == nil || c.UserID == "" {
			writeErr(w, http.StatusUnauthorized, "UNAUTHORIZED", "Authentication required", nil)
			return
		}
		var active bool
		if err := s.pool.QueryRow(r.Context(), `SELECT active FROM users WHERE id=$1`, c.UserID).Scan(&active); err != nil || !active {
			writeErr(w, http.StatusUnauthorized, "USER_INACTIVE", "User account is inactive or no longer exists", nil)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) handleServeUpload(w http.ResponseWriter, r *http.Request) {
	name := filepath.Base(chi.URLParam(r, "filename"))
	if name == "" || name == "." || name == "/" || strings.Contains(name, "..") {
		writeErr(w, http.StatusBadRequest, "INVALID_PATH", "Invalid filename", nil)
		return
	}
	full := filepath.Join(s.cfg.UploadDir, name)
	info, err := os.Stat(full)
	if err != nil || info.IsDir() {
		writeErr(w, http.StatusNotFound, "NOT_FOUND", "File not found", nil)
		return
	}
	w.Header().Set("X-Content-Type-Options", "nosniff")
	http.ServeFile(w, r, full)
}

func writeServiceErr(w http.ResponseWriter, err error) {
	var ce *service.ConflictError
	if errors.As(err, &ce) {
		writeErr(w, http.StatusConflict, ce.Code, ce.Message, map[string]any{
			"resource_type": ce.ResourceType,
			"alternatives":  ce.Alternatives,
		})
		return
	}
	msg := err.Error()
	switch {
	case strings.HasPrefix(msg, "NOT_FOUND:"):
		writeErr(w, http.StatusNotFound, "NOT_FOUND", strings.TrimSpace(strings.TrimPrefix(msg, "NOT_FOUND:")), nil)
	case strings.HasPrefix(msg, "CONFLICT:"):
		writeErr(w, http.StatusConflict, "CONFLICT", strings.TrimSpace(strings.TrimPrefix(msg, "CONFLICT:")), nil)
	case strings.HasPrefix(msg, "FORBIDDEN:"):
		writeErr(w, http.StatusForbidden, "FORBIDDEN", strings.TrimSpace(strings.TrimPrefix(msg, "FORBIDDEN:")), nil)
	case strings.HasPrefix(msg, "OVERRIDE_REASON_REQUIRED:"):
		writeErr(w, http.StatusBadRequest, "OVERRIDE_REASON_REQUIRED", strings.TrimSpace(strings.TrimPrefix(msg, "OVERRIDE_REASON_REQUIRED:")), nil)
	case strings.HasPrefix(msg, "INVALID_METER:"):
		writeErr(w, http.StatusBadRequest, "INVALID_METER", strings.TrimSpace(strings.TrimPrefix(msg, "INVALID_METER:")), nil)
	case strings.HasPrefix(msg, "INVALID_OTP:"):
		writeErr(w, http.StatusBadRequest, "INVALID_OTP", strings.TrimSpace(strings.TrimPrefix(msg, "INVALID_OTP:")), nil)
	case strings.HasPrefix(msg, "ZERO_QUANTITY_BILL:"):
		writeErr(w, http.StatusBadRequest, "ZERO_QUANTITY_BILL", strings.TrimSpace(strings.TrimPrefix(msg, "ZERO_QUANTITY_BILL:")), nil)
	case strings.HasPrefix(msg, "INVALID_STATE:"):
		writeErr(w, http.StatusConflict, "INVALID_STATE", strings.TrimSpace(strings.TrimPrefix(msg, "INVALID_STATE:")), nil)
	case strings.HasPrefix(msg, "VALIDATION_ERROR:"):
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", strings.TrimSpace(strings.TrimPrefix(msg, "VALIDATION_ERROR:")), nil)
	default:
		// C17: Do not leak internal database details in 500 responses
		writeErr(w, http.StatusInternalServerError, "INTERNAL_ERROR", "An unexpected server error occurred", nil)
	}
}

func decodeJSON(r *http.Request, dst any) error {
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		// Retry laxly if extra UI metadata field was supplied
		return err
	}
	return nil
}

func decodeJSONLax(r *http.Request, dst any) error {
	return json.NewDecoder(r.Body).Decode(dst)
}

func safeExt(name string) string {
	ext := strings.ToLower(filepath.Ext(name))
	switch ext {
	case ".jpg", ".jpeg", ".png", ".webp", ".ogg", ".mp3", ".wav", ".m4a":
		return ext
	default:
		return ".bin"
	}
}
