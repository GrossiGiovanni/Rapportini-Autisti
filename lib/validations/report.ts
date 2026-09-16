import { z } from "zod";

const timeString = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Orario non valido (HH:MM)");

const optionalTime = z
  .union([timeString, z.literal("")])
  .optional()
  .transform((v) => (v ? v : null));

const optionalText = z
  .string()
  .optional()
  .transform((v) => {
    const trimmed = v?.trim();
    return trimmed ? trimmed : null;
  });

export const routeSchema = z.object({
  departure_place: z.string().trim().min(1, "Partenza obbligatoria"),
  arrival_place: z.string().trim().min(1, "Arrivo obbligatorio"),
  customer: optionalText,
  job_reference: optionalText,
  notes: optionalText,
  // Targa del semirimorchio agganciato nella tratta, digitata a mano.
  // Facoltativa: resta vuota con una motrice o viaggiando senza rimorchio.
  trailer_plate: z
    .string()
    .max(60, "Targa semirimorchio troppo lunga")
    .optional()
    .transform((v) => {
      const trimmed = v?.trim();
      return trimmed ? trimmed : null;
    }),
});

export const checklistAnswerSchema = z
  .object({
    checklist_item_id: z.string().uuid(),
    status: z.enum(["ok", "not_ok", "na"]),
    note: optionalText,
  })
  .refine((item) => item.status !== "not_ok" || item.note !== null, {
    message: "Nota obbligatoria per le voci Non OK",
    path: ["note"],
  });

/**
 * Dati comuni del rapportino. Data, mezzo e km partenza sono obbligatori
 * anche in bozza.
 */
const reportBaseSchema = z.object({
  report_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data obbligatoria"),
  // Targa del mezzo digitata a mano dall'autista: obbligatoria anche in bozza
  vehicle_plate: z
    .string({ required_error: "Mezzo obbligatorio" })
    .trim()
    .min(1, "Mezzo obbligatorio")
    .max(60, "Targa mezzo troppo lunga"),
  start_km: z.coerce
    .number({ invalid_type_error: "Km partenza obbligatori" })
    .int("I km devono essere un numero intero")
    .min(0, "Km partenza non validi"),
  end_km: z
    .union([z.coerce.number().int().min(0), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v === undefined || v === null ? null : v)),
  morning_start: optionalTime,
  morning_end: optionalTime,
  afternoon_start: optionalTime,
  afternoon_end: optionalTime,
  normal_hours: z
    .union([z.coerce.number().min(0).max(24), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v === undefined || v === null ? null : v)),
  overtime_hours: z
    .union([z.coerce.number().min(0).max(24), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v === undefined || v === null ? null : v)),
  transfer_flag: z.boolean().default(false),
  transfer_location: optionalText,
  driver_notes: optionalText,
  routes: z.array(routeSchema).default([]),
  checklist: z.array(checklistAnswerSchema).default([]),
});

/** Salvataggio in bozza: validazioni minime. */
export const reportDraftSchema = reportBaseSchema.refine(
  (data) => data.end_km === null || data.end_km > data.start_km,
  {
    message: "I km di arrivo devono essere maggiori dei km di partenza",
    path: ["end_km"],
  }
);

/** Invio del rapportino: tutte le validazioni obbligatorie. */
export const reportSubmitSchema = reportBaseSchema
  .extend({
    end_km: z.coerce
      .number({ invalid_type_error: "Km arrivo obbligatori prima dell'invio" })
      .int("I km devono essere un numero intero")
      .min(0),
    routes: z
      .array(routeSchema)
      .min(1, "Inserire almeno una tratta prima dell'invio"),
  })
  .refine((data) => data.end_km > data.start_km, {
    message: "I km di arrivo devono essere maggiori dei km di partenza",
    path: ["end_km"],
  });

export type ReportDraftInput = z.input<typeof reportDraftSchema>;
export type ReportSubmitInput = z.input<typeof reportSubmitSchema>;
export type ReportFormData = z.output<typeof reportDraftSchema>;
