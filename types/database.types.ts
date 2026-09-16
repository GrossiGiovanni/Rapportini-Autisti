/**
 * Tipi TypeScript del database Supabase.
 * Mantenuti manualmente in linea con supabase/migrations.
 * Rigenerabili con: npx supabase gen types typescript --project-id <ref>
 */

export type UserRole = "driver" | "office" | "admin";
export type ReportStatus = "draft" | "submitted" | "approved" | "rejected";
export type ChecklistStatus = "ok" | "not_ok" | "na";
export type VehicleType = "trattore" | "semirimorchio" | "motrice";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      companies: {
        Row: {
          id: string;
          name: string;
          vat_number: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          vat_number?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          vat_number?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          company_id: string | null;
          full_name: string;
          role: UserRole;
          phone: string | null;
          active: boolean;
          created_at: string;
        };
        Insert: {
          id: string;
          company_id?: string | null;
          full_name: string;
          role: UserRole;
          phone?: string | null;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string | null;
          full_name?: string;
          role?: UserRole;
          phone?: string | null;
          active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      vehicles: {
        Row: {
          id: string;
          company_id: string | null;
          plate: string;
          model: string | null;
          current_km: number | null;
          active: boolean;
          notes: string | null;
          vehicle_type: VehicleType;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id?: string | null;
          plate: string;
          model?: string | null;
          current_km?: number | null;
          active?: boolean;
          notes?: string | null;
          vehicle_type?: VehicleType;
          created_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string | null;
          plate?: string;
          model?: string | null;
          current_km?: number | null;
          active?: boolean;
          notes?: string | null;
          vehicle_type?: VehicleType;
          created_at?: string;
        };
        Relationships: [];
      };
      driver_vehicle_assignments: {
        Row: {
          id: string;
          company_id: string | null;
          driver_id: string | null;
          vehicle_id: string | null;
          valid_from: string | null;
          valid_to: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id?: string | null;
          driver_id?: string | null;
          vehicle_id?: string | null;
          valid_from?: string | null;
          valid_to?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string | null;
          driver_id?: string | null;
          vehicle_id?: string | null;
          valid_from?: string | null;
          valid_to?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      daily_reports: {
        Row: {
          id: string;
          company_id: string | null;
          driver_id: string | null;
          vehicle_id: string | null;
          vehicle_plate: string | null;
          report_date: string;
          morning_start: string | null;
          morning_end: string | null;
          afternoon_start: string | null;
          afternoon_end: string | null;
          start_km: number;
          end_km: number | null;
          total_km: number | null;
          normal_hours: number | null;
          overtime_hours: number | null;
          transfer_flag: boolean;
          transfer_location: string | null;
          driver_notes: string | null;
          office_notes: string | null;
          status: ReportStatus;
          submitted_at: string | null;
          approved_at: string | null;
          approved_by: string | null;
          rejection_reason: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id?: string | null;
          driver_id?: string | null;
          vehicle_id?: string | null;
          vehicle_plate?: string | null;
          report_date: string;
          morning_start?: string | null;
          morning_end?: string | null;
          afternoon_start?: string | null;
          afternoon_end?: string | null;
          start_km: number;
          end_km?: number | null;
          normal_hours?: number | null;
          overtime_hours?: number | null;
          transfer_flag?: boolean;
          transfer_location?: string | null;
          driver_notes?: string | null;
          office_notes?: string | null;
          status?: ReportStatus;
          submitted_at?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          rejection_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string | null;
          driver_id?: string | null;
          vehicle_id?: string | null;
          vehicle_plate?: string | null;
          report_date?: string;
          morning_start?: string | null;
          morning_end?: string | null;
          afternoon_start?: string | null;
          afternoon_end?: string | null;
          start_km?: number;
          end_km?: number | null;
          normal_hours?: number | null;
          overtime_hours?: number | null;
          transfer_flag?: boolean;
          transfer_location?: string | null;
          driver_notes?: string | null;
          office_notes?: string | null;
          status?: ReportStatus;
          submitted_at?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          rejection_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      report_routes: {
        Row: {
          id: string;
          report_id: string | null;
          company_id: string | null;
          route_order: number;
          departure_place: string;
          arrival_place: string;
          customer: string | null;
          job_reference: string | null;
          notes: string | null;
          trailer_id: string | null;
          trailer_plate: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          report_id?: string | null;
          company_id?: string | null;
          route_order: number;
          departure_place: string;
          arrival_place: string;
          customer?: string | null;
          job_reference?: string | null;
          notes?: string | null;
          trailer_id?: string | null;
          trailer_plate?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          report_id?: string | null;
          company_id?: string | null;
          route_order?: number;
          departure_place?: string;
          arrival_place?: string;
          customer?: string | null;
          job_reference?: string | null;
          notes?: string | null;
          trailer_id?: string | null;
          trailer_plate?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      checklist_template_items: {
        Row: {
          id: string;
          company_id: string | null;
          code: string;
          label: string;
          sort_order: number;
          active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id?: string | null;
          code: string;
          label: string;
          sort_order: number;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string | null;
          code?: string;
          label?: string;
          sort_order?: number;
          active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      report_checklist_items: {
        Row: {
          id: string;
          report_id: string | null;
          checklist_item_id: string | null;
          status: ChecklistStatus;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          report_id?: string | null;
          checklist_item_id?: string | null;
          status: ChecklistStatus;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          report_id?: string | null;
          checklist_item_id?: string | null;
          status?: ChecklistStatus;
          note?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      report_status_history: {
        Row: {
          id: string;
          company_id: string | null;
          report_id: string | null;
          old_status: string | null;
          new_status: string | null;
          actor_id: string | null;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id?: string | null;
          report_id?: string | null;
          old_status?: string | null;
          new_status?: string | null;
          actor_id?: string | null;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string | null;
          report_id?: string | null;
          old_status?: string | null;
          new_status?: string | null;
          actor_id?: string | null;
          note?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      audit_log: {
        Row: {
          id: string;
          company_id: string | null;
          entity_type: string;
          entity_id: string;
          action: string;
          actor_id: string | null;
          old_data: Json | null;
          new_data: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id?: string | null;
          entity_type: string;
          entity_id: string;
          action: string;
          actor_id?: string | null;
          old_data?: Json | null;
          new_data?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string | null;
          entity_type?: string;
          entity_id?: string;
          action?: string;
          actor_id?: string | null;
          old_data?: Json | null;
          new_data?: Json | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      current_company_id: {
        Args: Record<string, never>;
        Returns: string;
      };
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      is_office: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      is_driver: {
        Args: Record<string, never>;
        Returns: boolean;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

export type Profile = Tables<"profiles">;
export type Company = Tables<"companies">;
export type Vehicle = Tables<"vehicles">;
export type DailyReport = Tables<"daily_reports">;
export type ReportRoute = Tables<"report_routes">;
export type ChecklistTemplateItem = Tables<"checklist_template_items">;
export type ReportChecklistItem = Tables<"report_checklist_items">;
export type ReportStatusHistory = Tables<"report_status_history">;
