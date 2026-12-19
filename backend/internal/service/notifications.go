package service

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Notification logging helpers take pgxpool.Pool or pgx.Tx directly.

func LogNotification(ctx context.Context, pool *pgxpool.Pool, phone, role, channel, tmpl, lang, body string, payload map[string]any) error {
	b, _ := json.Marshal(payload)
	if len(b) == 0 {
		b = []byte(`{}`)
	}
	_, err := pool.Exec(ctx, `
		INSERT INTO notifications (recipient_phone, recipient_role, channel, template, language, body, payload, status)
		VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, 'SENT')
	`, phone, role, channel, tmpl, lang, body, string(b))
	return err
}

func LogNotificationTx(ctx context.Context, tx pgx.Tx, phone, role, channel, tmpl, lang, body string, payload map[string]any) error {
	b, _ := json.Marshal(payload)
	if len(b) == 0 {
		b = []byte(`{}`)
	}
	_, err := tx.Exec(ctx, `
		INSERT INTO notifications (recipient_phone, recipient_role, channel, template, language, body, payload, status)
		VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, 'SENT')
	`, phone, role, channel, tmpl, lang, body, string(b))
	return err
}

func FormatTemplate(tmpl, lang string, args map[string]string) string {
	switch tmpl {
	case "REQUEST_RECEIVED":
		if lang == "en" {
			return fmt.Sprintf("Dharti Agri: Your request for %s has been received. Queue ID: %s.", args["product"], args["ref"])
		}
		return fmt.Sprintf("धरती एग्री: आपकी %s की बुकिंग मिल गई है। कतार संदर्भ: %s।", args["product"], args["ref"])
	case "BOOKING_CONFIRMED":
		if lang == "en" {
			return fmt.Sprintf("Dharti Agri: Booking confirmed on %s. Machine: %s, Operator: %s (%s).", args["slot"], args["machine"], args["operator"], args["operator_phone"])
		}
		return fmt.Sprintf("धरती एग्री: आपकी बुकिंग %s के लिए पक्की हुई। मशीन: %s, ऑपरेटर: %s (%s)।", args["slot"], args["machine"], args["operator"], args["operator_phone"])
	case "QUEUE_CHANGED":
		if lang == "en" {
			return fmt.Sprintf("Dharti Agri: Your queue position updated to #%s. Reason: %s.", args["rank"], args["reason"])
		}
		return fmt.Sprintf("धरती एग्री: आपकी कतार संख्या अब #%s है। कारण: %s।", args["rank"], args["reason"])
	case "RESCHEDULED":
		if lang == "en" {
			return fmt.Sprintf("Dharti Agri: Your job was rescheduled to %s. Reason: %s.", args["slot"], args["reason"])
		}
		return fmt.Sprintf("धरती एग्री: आपका काम %s पर पुनर्निर्धारित किया गया है। कारण: %s।", args["slot"], args["reason"])
	case "JOB_COMPLETED":
		if lang == "en" {
			return fmt.Sprintf("Dharti Agri: Work completed (%s). Please confirm on operator screen or call office.", args["summary"])
		}
		return fmt.Sprintf("धरती एग्री: काम पूरा हुआ (%s)। कृपया ऑपरेटर के फोन पर पुष्टि करें।", args["summary"])
	case "BILL_ISSUED":
		if lang == "en" {
			return fmt.Sprintf("Dharti Agri: Bill %s issued for ₹%s (No GST applicable). View link: %s", args["bill_no"], args["amount"], args["link"])
		}
		return fmt.Sprintf("धरती एग्री: बिल %s जारी हुआ — राशि ₹%s (बिना GST)। लिंक: %s", args["bill_no"], args["amount"], args["link"])
	case "PAYMENT_REMINDER":
		if lang == "en" {
			return fmt.Sprintf("Dharti Agri: Reminder — pending balance ₹%s. Pay via UPI: dharti.agri@upi.", args["amount"])
		}
		return fmt.Sprintf("धरती एग्री: बकाया राशि ₹%s शेष है। कृपया UPI: dharti.agri@upi पर भुगतान करें।", args["amount"])
	case "BREAKDOWN_ALERT":
		if lang == "en" {
			return fmt.Sprintf("ALERT: Machine %s reported BROKEN (%s). Please inspect immediately.", args["machine"], args["reason"])
		}
		return fmt.Sprintf("अलर्ट: मशीन %s खराब हो गई है (%s)। कृपया तुरंत जांच करें।", args["machine"], args["reason"])
	case "AT_RISK_NOTICE":
		if lang == "en" {
			return fmt.Sprintf("Dharti Agri: Machine %s had a breakdown. Your booking for %s is being reassigned; we will share a new slot shortly.", args["machine"], args["slot"])
		}
		return fmt.Sprintf("धरती एग्री: मशीन %s में खराबी के कारण %s वाला काम दूसरी मशीन को दिया जा रहा है। नया समय जल्द भेजा जाएगा।", args["machine"], args["slot"])
	case "SERVICE_DUE":
		if lang == "en" {
			return fmt.Sprintf("Service alert: Machine %s is at %s engine hours (due at %s h).", args["machine"], args["hours"], args["due"])
		}
		return fmt.Sprintf("सर्विस अलर्ट: मशीन %s के %s इंजन घंटे पूरे हुए (सर्विस सीमा %s घंटे)।", args["machine"], args["hours"], args["due"])
	case "STRAW_REAPER_SUGGESTION":
		if lang == "en" {
			return fmt.Sprintf("Dharti Agri: Combine harvest done on %s! Book a Straw Reaper within %s days to avoid stubble burning and protect MSP benefits.", args["field"], args["days"])
		}
		return fmt.Sprintf("धरती एग्री: %s खेत की कटाई पूरी! पराली जलाने से सरकारी लाभ/MSP पर असर पड़ सकता है — अगले %s दिनों में स्ट्रॉ रीपर बुक करें।", args["field"], args["days"])
	case "TOOL_OVERDUE":
		if lang == "en" {
			return fmt.Sprintf("Dharti Agri: Tool %s is overdue. Late fee ₹%s/day applies. Please return soon.", args["tool"], args["rate"])
		}
		return fmt.Sprintf("धरती एग्री: उपकरण %s वापस करने की तारीख निकल चुकी है। विलंब शुल्क ₹%s/दिन लागू है।", args["tool"], args["rate"])
	default:
		return tmpl
	}
}
