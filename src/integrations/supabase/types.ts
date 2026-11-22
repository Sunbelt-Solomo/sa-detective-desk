export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      case_activities: {
        Row: {
          activity_type: string
          case_id: string
          created_at: string
          description: string
          id: string
          metadata: Json | null
          user_id: string
        }
        Insert: {
          activity_type: string
          case_id: string
          created_at?: string
          description: string
          id?: string
          metadata?: Json | null
          user_id: string
        }
        Update: {
          activity_type?: string
          case_id?: string
          created_at?: string
          description?: string
          id?: string
          metadata?: Json | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_activities_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
        ]
      }
      case_assignments: {
        Row: {
          assigned_at: string
          case_id: string
          id: string
          user_id: string
        }
        Insert: {
          assigned_at?: string
          case_id: string
          id?: string
          user_id: string
        }
        Update: {
          assigned_at?: string
          case_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_assignments_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
        ]
      }
      case_collaborating_departments: {
        Row: {
          added_at: string
          added_by: string
          case_id: string
          department_id: string
          id: string
          notes: string | null
        }
        Insert: {
          added_at?: string
          added_by: string
          case_id: string
          department_id: string
          id?: string
          notes?: string | null
        }
        Update: {
          added_at?: string
          added_by?: string
          case_id?: string
          department_id?: string
          id?: string
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "case_collaborating_departments_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_collaborating_departments_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      case_informants: {
        Row: {
          added_at: string
          added_by: string
          case_id: string
          contribution: string | null
          id: string
          informant_id: string
        }
        Insert: {
          added_at?: string
          added_by: string
          case_id: string
          contribution?: string | null
          id?: string
          informant_id: string
        }
        Update: {
          added_at?: string
          added_by?: string
          case_id?: string
          contribution?: string | null
          id?: string
          informant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_informants_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_informants_informant_id_fkey"
            columns: ["informant_id"]
            isOneToOne: false
            referencedRelation: "confidential_informants"
            referencedColumns: ["id"]
          },
        ]
      }
      case_notes: {
        Row: {
          author_id: string
          case_id: string
          content: string
          created_at: string
          id: string
        }
        Insert: {
          author_id: string
          case_id: string
          content: string
          created_at?: string
          id?: string
        }
        Update: {
          author_id?: string
          case_id?: string
          content?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_notes_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
        ]
      }
      case_parties: {
        Row: {
          added_at: string
          added_by: string
          case_id: string
          id: string
          notes: string | null
          party_id: string
          party_type: string
        }
        Insert: {
          added_at?: string
          added_by: string
          case_id: string
          id?: string
          notes?: string | null
          party_id: string
          party_type: string
        }
        Update: {
          added_at?: string
          added_by?: string
          case_id?: string
          id?: string
          notes?: string | null
          party_id?: string
          party_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_parties_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_parties_party_id_fkey"
            columns: ["party_id"]
            isOneToOne: false
            referencedRelation: "parties"
            referencedColumns: ["id"]
          },
        ]
      }
      cases: {
        Row: {
          cad_incident_numbers: string[] | null
          case_number: string
          closed_at: string | null
          created_at: string
          created_by: string
          department_id: string | null
          description: string | null
          id: string
          lead_detective_id: string | null
          location: string | null
          persons_of_interest: string[] | null
          priority: Database["public"]["Enums"]["case_priority"]
          status: Database["public"]["Enums"]["case_status"]
          suspects: string[] | null
          title: string
          updated_at: string
          victims: string[] | null
        }
        Insert: {
          cad_incident_numbers?: string[] | null
          case_number: string
          closed_at?: string | null
          created_at?: string
          created_by: string
          department_id?: string | null
          description?: string | null
          id?: string
          lead_detective_id?: string | null
          location?: string | null
          persons_of_interest?: string[] | null
          priority?: Database["public"]["Enums"]["case_priority"]
          status?: Database["public"]["Enums"]["case_status"]
          suspects?: string[] | null
          title: string
          updated_at?: string
          victims?: string[] | null
        }
        Update: {
          cad_incident_numbers?: string[] | null
          case_number?: string
          closed_at?: string | null
          created_at?: string
          created_by?: string
          department_id?: string | null
          description?: string | null
          id?: string
          lead_detective_id?: string | null
          location?: string | null
          persons_of_interest?: string[] | null
          priority?: Database["public"]["Enums"]["case_priority"]
          status?: Database["public"]["Enums"]["case_status"]
          suspects?: string[] | null
          title?: string
          updated_at?: string
          victims?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "cases_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      confidential_informants: {
        Row: {
          code_name: string
          contact_info: string | null
          created_at: string
          created_by: string
          department_id: string | null
          description: string | null
          handler_id: string | null
          id: string
          real_name: string | null
          reliability_rating: number | null
          status: Database["public"]["Enums"]["informant_status"]
          updated_at: string
        }
        Insert: {
          code_name: string
          contact_info?: string | null
          created_at?: string
          created_by: string
          department_id?: string | null
          description?: string | null
          handler_id?: string | null
          id?: string
          real_name?: string | null
          reliability_rating?: number | null
          status?: Database["public"]["Enums"]["informant_status"]
          updated_at?: string
        }
        Update: {
          code_name?: string
          contact_info?: string | null
          created_at?: string
          created_by?: string
          department_id?: string | null
          description?: string | null
          handler_id?: string | null
          id?: string
          real_name?: string | null
          reliability_rating?: number | null
          status?: Database["public"]["Enums"]["informant_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "confidential_informants_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      department_admins: {
        Row: {
          created_at: string | null
          department_id: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          department_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          department_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "department_admins_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      department_ranks: {
        Row: {
          created_at: string | null
          department_id: string
          id: string
          rank_name: string
          sort_order: number | null
        }
        Insert: {
          created_at?: string | null
          department_id: string
          id?: string
          rank_name: string
          sort_order?: number | null
        }
        Update: {
          created_at?: string | null
          department_id?: string
          id?: string
          rank_name?: string
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "department_ranks_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          case_prefix: string
          created_at: string | null
          division: string | null
          id: string
          logo_url: string | null
          name: string
          short_name: string
          updated_at: string | null
        }
        Insert: {
          case_prefix: string
          created_at?: string | null
          division?: string | null
          id?: string
          logo_url?: string | null
          name: string
          short_name: string
          updated_at?: string | null
        }
        Update: {
          case_prefix?: string
          created_at?: string | null
          division?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          short_name?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      discord_notification_settings: {
        Row: {
          channel_id: string
          created_at: string
          department_id: string
          enabled: boolean
          guild_id: string | null
          id: string
          role_id: string | null
          updated_at: string
        }
        Insert: {
          channel_id: string
          created_at?: string
          department_id: string
          enabled?: boolean
          guild_id?: string | null
          id?: string
          role_id?: string | null
          updated_at?: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          department_id?: string
          enabled?: boolean
          guild_id?: string | null
          id?: string
          role_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "discord_notification_settings_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: true
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      discord_role_mappings: {
        Row: {
          app_role: Database["public"]["Enums"]["app_role"] | null
          created_at: string
          department_id: string
          discord_role_id: string
          discord_role_name: string | null
          guild_id: string
          guild_name: string | null
          id: string
          priority: number
          rank_name: string | null
        }
        Insert: {
          app_role?: Database["public"]["Enums"]["app_role"] | null
          created_at?: string
          department_id: string
          discord_role_id: string
          discord_role_name?: string | null
          guild_id: string
          guild_name?: string | null
          id?: string
          priority?: number
          rank_name?: string | null
        }
        Update: {
          app_role?: Database["public"]["Enums"]["app_role"] | null
          created_at?: string
          department_id?: string
          discord_role_id?: string
          discord_role_name?: string | null
          guild_id?: string
          guild_name?: string | null
          id?: string
          priority?: number
          rank_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "discord_role_mappings_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      evidence: {
        Row: {
          case_id: string
          chain_of_custody: string[] | null
          collected_by: string
          collected_date: string
          created_at: string
          current_custodian_id: string | null
          current_custodian_name: string | null
          description: string
          evidence_type: Database["public"]["Enums"]["evidence_type"]
          id: string
          image_url: string | null
          location: string
          updated_at: string
        }
        Insert: {
          case_id: string
          chain_of_custody?: string[] | null
          collected_by: string
          collected_date?: string
          created_at?: string
          current_custodian_id?: string | null
          current_custodian_name?: string | null
          description: string
          evidence_type: Database["public"]["Enums"]["evidence_type"]
          id?: string
          image_url?: string | null
          location: string
          updated_at?: string
        }
        Update: {
          case_id?: string
          chain_of_custody?: string[] | null
          collected_by?: string
          collected_date?: string
          created_at?: string
          current_custodian_id?: string | null
          current_custodian_name?: string | null
          description?: string
          evidence_type?: Database["public"]["Enums"]["evidence_type"]
          id?: string
          image_url?: string | null
          location?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "evidence_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
        ]
      }
      evidence_custody_transfers: {
        Row: {
          created_at: string
          evidence_id: string
          from_officer_id: string | null
          from_officer_name: string | null
          id: string
          notes: string | null
          reason: string | null
          to_officer_id: string | null
          to_officer_name: string | null
          transfer_date: string
        }
        Insert: {
          created_at?: string
          evidence_id: string
          from_officer_id?: string | null
          from_officer_name?: string | null
          id?: string
          notes?: string | null
          reason?: string | null
          to_officer_id?: string | null
          to_officer_name?: string | null
          transfer_date?: string
        }
        Update: {
          created_at?: string
          evidence_id?: string
          from_officer_id?: string | null
          from_officer_name?: string | null
          id?: string
          notes?: string | null
          reason?: string | null
          to_officer_id?: string | null
          to_officer_name?: string | null
          transfer_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "evidence_custody_transfers_evidence_id_fkey"
            columns: ["evidence_id"]
            isOneToOne: false
            referencedRelation: "evidence"
            referencedColumns: ["id"]
          },
        ]
      }
      parties: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          discord_id: string | null
          discord_username: string | null
          id: string
          name: string
          ooc_notes: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          discord_id?: string | null
          discord_username?: string | null
          id?: string
          name: string
          ooc_notes?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          discord_id?: string | null
          discord_username?: string | null
          id?: string
          name?: string
          ooc_notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          badge_number: string
          created_at: string
          department: string
          department_id: string | null
          discord_id: string | null
          discord_username: string | null
          full_name: string
          id: string
          rank: string
          updated_at: string
          user_id: string
        }
        Insert: {
          badge_number: string
          created_at?: string
          department?: string
          department_id?: string | null
          discord_id?: string | null
          discord_username?: string | null
          full_name: string
          id?: string
          rank?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          badge_number?: string
          created_at?: string
          department?: string
          department_id?: string | null
          discord_id?: string | null
          discord_username?: string | null
          full_name?: string
          id?: string
          rank?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      user_department_badges: {
        Row: {
          badge_number: string
          created_at: string
          department_id: string
          display_name: string | null
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          badge_number: string
          created_at?: string
          department_id: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          badge_number?: string
          created_at?: string
          department_id?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_department_badges_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_view_case: {
        Args: { _case_id: string; _user_id: string }
        Returns: boolean
      }
      get_user_department: { Args: { _user_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_authorized_personnel: { Args: { _user_id: string }; Returns: boolean }
      is_department_admin: {
        Args: { _department_id: string; _user_id: string }
        Returns: boolean
      }
      is_global_admin: { Args: { _user_id: string }; Returns: boolean }
      is_officer_only: { Args: { _user_id: string }; Returns: boolean }
      user_can_access_department: {
        Args: { _department_id: string; _user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "lead_detective"
        | "detective"
        | "officer"
        | "system_admin"
      case_priority: "low" | "medium" | "high" | "critical"
      case_status: "open" | "active" | "closed" | "cold"
      evidence_type:
        | "physical"
        | "digital"
        | "document"
        | "testimony"
        | "forensic"
      informant_status: "active" | "inactive" | "unreliable" | "deceased"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "admin",
        "lead_detective",
        "detective",
        "officer",
        "system_admin",
      ],
      case_priority: ["low", "medium", "high", "critical"],
      case_status: ["open", "active", "closed", "cold"],
      evidence_type: [
        "physical",
        "digital",
        "document",
        "testimony",
        "forensic",
      ],
      informant_status: ["active", "inactive", "unreliable", "deceased"],
    },
  },
} as const
