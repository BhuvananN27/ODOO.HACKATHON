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

	// Static uploads serving
	fileServer := http.FileServer(http.Dir(s.cfg.UploadDir))
	r.Handle("/uploads/*", http.StripPrefix("/uploads/", fileServer))

	// Public auth & signed farmer link endpoints
	r.Post("/api/auth/login", s.handleLogin)
	r.Get("/api/public/bill/{id}", s.handlePublicBill)
	r.Get("/api/public/queue/{requestId}", s.handlePublicQueue)

	// Authenticated routes
	r.Group(func(pr chi.Router) {
		pr.Use(auth.Middleware(s.cfg.JWTSecret))

		pr.Get("/api/me", s.handleMe)
		pr.Get("/api/meta", s.handleMeta)
		pr.Post("/api/uploads", s.handleUpload)

		// Farmers, Fields, Groups
		pr.Get("/api/farmers", s.handleListFarmers)
		pr.Post("/api/farmers", s.handleCreateFarmer)
		pr.Get("/api/farmers/{id}", s.handleGetFarmer)
		pr.Get("/api/farmers/{id}/ledger", s.handleFarmerLedger)
		pr.Post("/api/farmers/{id}/fields", s.handleCreateField)
		pr.Patch("/api/fields/{id}", s.handleUpdateField)
		pr.Get("/api/groups", s.handleListGroups)
		pr.Post("/api/groups", s.handleCreateGroup)
		pr.Post("/api/groups/{id}/members", s.handleAddGroupMember)

		// Intake Inbox & Requests
		pr.Get("/api/inbox", s.handleListInbox)
		pr.Post("/api/inbox", s.handleCreateInbox)
		pr.Post("/api/inbox/{id}/callback", s.handleInboxCallback)
		pr.Post("/api/inbox/{id}/convert", s.handleConvertInbox)
		pr.Post("/api/inbox/{id}/close", s.handleCloseInbox)

		pr.Get("/api/requests", s.handleListRequests)
		pr.Post("/api/requests", s.handleCreateRequest)
		pr.Patch("/api/requests/{id}", s.handleUpdateRequest)

		// Fair Queue
		pr.Get("/api/queue", s.handleGetQueue)
		pr.With(auth.RequireRoles(domain.RoleOwner, domain.RoleManager)).Post("/api/queue/{id}/override", s.handleQueueOverride)

		// Scheduling & Jobs
		pr.Get("/api/schedule", s.handleGetSchedule)
		pr.Post("/api/requests/{id}/suggest", s.handleSuggestSlots)
		pr.With(auth.RequireRoles(domain.RoleOwner, domain.RoleManager)).Post("/api/jobs", s.handleAssignJob)
		pr.Get("/api/jobs", s.handleListJobs)
		pr.Get("/api/jobs/{id}", s.handleGetJob)
		pr.With(auth.RequireRoles(domain.RoleOwner, domain.RoleManager)).Post("/api/jobs/{id}/reschedule", s.handleRescheduleJob)

		pr.Get("/api/operators/me/jobs", s.handleMyJobs)
		pr.Get("/api/operators/me/hours", s.handleMyHours)
		pr.Post("/api/jobs/{id}/start", s.handleStartJob)
		pr.Post("/api/jobs/{id}/end", s.handleEndJob)
		pr.Post("/api/jobs/{id}/events", s.handleAddJobEvent)
		pr.Post("/api/jobs/{id}/confirm", s.handleConfirmJob)
		pr.Post("/api/jobs/{id}/dispute", s.handleDisputeJob)
		pr.With(auth.RequireRoles(domain.RoleOwner, domain.RoleManager)).Post("/api/jobs/{id}/resolve", s.handleResolveJob)

		// Fleet, Diesel, Breakdowns, Maintenance, Follow-ups
		pr.Get("/api/machines", s.handleListMachines)
		pr.Get("/api/machines/{id}/diesel", s.handleListDiesel)
		pr.Post("/api/machines/{id}/diesel", s.handleAddDiesel)
		pr.Patch("/api/machines/{id}/status", s.handleUpdateMachineStatus)
		pr.Post("/api/machines/{id}/breakdown", s.handleReportBreakdown)
		pr.Post("/api/machines/{id}/service", s.handleLogService)
		pr.Get("/api/breakdowns", s.handleListBreakdowns)
		pr.Get("/api/spares", s.handleListSpares)
		pr.Get("/api/followups", s.handleListFollowups)
		pr.Post("/api/followups/{id}/convert", s.handleConvertFollowup)

		// Small Tools Rental
		pr.Get("/api/tools", s.handleListTools)
		pr.Get("/api/tool-rentals", s.handleListToolRentals)
		pr.Get("/api/tool-rentals/overdue", s.handleListOverdueTools)
		pr.Post("/api/tools/{id}/checkout", s.handleCheckoutTool)
		pr.Post("/api/tool-rentals/{id}/checkin", s.handleCheckinTool)

		// Billing, Payments, Promises
		pr.Get("/api/bills", s.handleListBills)
		pr.Post("/api/jobs/{id}/bill", s.handleGenerateBill)
		pr.Get("/api/bills/{id}", s.handleGetBill)
		pr.Get("/api/bills/{id}/link", s.handleGetBillLink)
		pr.With(auth.RequireRoles(domain.RoleOwner, domain.RoleManager)).Post("/api/bills/{id}/adjust", s.handleAdjustBill)
		pr.Get("/api/payments", s.handleListPayments)
		pr.With(auth.RequireRoles(domain.RoleOwner, domain.RoleManager)).Post("/api/payments", s.handleRecordPayment)
		pr.With(auth.RequireRoles(domain.RoleOwner, domain.RoleManager)).Post("/api/payments/{id}/reverse", s.handleReversePayment)
		pr.Get("/api/promises", s.handleListPromises)
		pr.Post("/api/promises", s.handleCreatePromise)
		pr.Post("/api/reminders/send", s.handleSendPaymentReminders)

		// Reports & Dashboard
		pr.Get("/api/reports/dashboard", s.handleDashboard)
		pr.Get("/api/reports/machines", s.handleReportMachines)
		pr.Get("/api/reports/receivables", s.handleReportReceivables)
		pr.Get("/api/reports/overrides", s.handleReportOverrides)
		pr.Get("/api/reports/reconcile", s.handleReconcile)

		// Notifications & Admin
		pr.Get("/api/notifications", s.handleListNotifications)
		pr.Get("/api/config", s.handleGetConfig)
		pr.With(auth.RequireRoles(domain.RoleOwner, domain.RoleManager)).Patch("/api/config", s.handleUpdateConfig)
		pr.Get("/api/audit", s.handleListAudit)
		pr.Get("/api/users", s.handleListUsers)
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
	case strings.HasPrefix(msg, "OVERRIDE_REASON_REQUIRED:"):
		writeErr(w, http.StatusBadRequest, "OVERRIDE_REASON_REQUIRED", strings.TrimSpace(strings.TrimPrefix(msg, "OVERRIDE_REASON_REQUIRED:")), nil)
	case strings.HasPrefix(msg, "INVALID_METER:"):
		writeErr(w, http.StatusBadRequest, "INVALID_METER", strings.TrimSpace(strings.TrimPrefix(msg, "INVALID_METER:")), nil)
	case strings.HasPrefix(msg, "INVALID_STATE:"):
		writeErr(w, http.StatusConflict, "INVALID_STATE", strings.TrimSpace(strings.TrimPrefix(msg, "INVALID_STATE:")), nil)
	case strings.HasPrefix(msg, "VALIDATION_ERROR:"):
		writeErr(w, http.StatusBadRequest, "VALIDATION_ERROR", strings.TrimSpace(strings.TrimPrefix(msg, "VALIDATION_ERROR:")), nil)
	default:
		writeErr(w, http.StatusInternalServerError, "INTERNAL_ERROR", msg, nil)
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
