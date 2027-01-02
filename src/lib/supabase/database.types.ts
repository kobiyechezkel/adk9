// Generated from the live schema: pnpm exec supabase gen types --lang=typescript --remote
// Regenerate after every migration; do not edit by hand.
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
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      articles: {
        Row: {
          body: string
          cover_alt: string
          cover_path: string | null
          created_at: string
          id: string
          published_at: string | null
          slug: string
          status: Database["public"]["Enums"]["content_status"]
          summary: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          cover_alt?: string
          cover_path?: string | null
          created_at?: string
          id?: string
          published_at?: string | null
          slug: string
          status?: Database["public"]["Enums"]["content_status"]
          summary?: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          cover_alt?: string
          cover_path?: string | null
          created_at?: string
          id?: string
          published_at?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["content_status"]
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      course_groups: {
        Row: {
          course_id: string
          created_at: string
          updated_at: string
          whatsapp_url: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          updated_at?: string
          whatsapp_url: string
        }
        Update: {
          course_id?: string
          created_at?: string
          updated_at?: string
          whatsapp_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_groups_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: true
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          audience: string
          created_at: string
          description: string
          id: string
          price_agorot: number | null
          slug: string
          sort_order: number
          status: Database["public"]["Enums"]["content_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          created_at?: string
          description?: string
          id?: string
          price_agorot?: number | null
          slug: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          title: string
          updated_at?: string
        }
        Update: {
          audience?: string
          created_at?: string
          description?: string
          id?: string
          price_agorot?: number | null
          slug?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      entitlements: {
        Row: {
          course_id: string | null
          created_at: string
          ends_at: string | null
          id: string
          kind: Database["public"]["Enums"]["entitlement_kind"]
          order_id: string | null
          source: string | null
          starts_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id?: string | null
          created_at?: string
          ends_at?: string | null
          id?: string
          kind: Database["public"]["Enums"]["entitlement_kind"]
          order_id?: string | null
          source?: string | null
          starts_at?: string
          user_id: string
        }
        Update: {
          course_id?: string | null
          created_at?: string
          ends_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["entitlement_kind"]
          order_id?: string | null
          source?: string | null
          starts_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entitlements_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entitlements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_bodies: {
        Row: {
          body: string
          lesson_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          lesson_id: string
          updated_at?: string
        }
        Update: {
          body?: string
          lesson_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_bodies_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: true
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_files: {
        Row: {
          created_at: string
          file_name: string
          id: string
          lesson_id: string
          mime_type: string
          size_bytes: number
          sort_order: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          id?: string
          lesson_id: string
          mime_type: string
          size_bytes: number
          sort_order?: number
          storage_path: string
        }
        Update: {
          created_at?: string
          file_name?: string
          id?: string
          lesson_id?: string
          mime_type?: string
          size_bytes?: number
          sort_order?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_files_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          course_id: string
          created_at: string
          current_video_id: string | null
          id: string
          slug: string
          sort_order: number
          status: Database["public"]["Enums"]["content_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          current_video_id?: string | null
          id?: string
          slug: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          title: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          current_video_id?: string | null
          id?: string
          slug?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lessons_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lessons_current_video_id_fkey"
            columns: ["current_video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          amount_agorot: number
          cardcom_low_profile_id: string | null
          cardcom_page_url: string | null
          cardcom_terminal: number
          cardcom_transaction_id: string | null
          course_id: string
          course_title: string
          created_at: string
          currency: string
          document_number: string | null
          id: string
          last_checked_at: string | null
          needs_review: boolean
          page_created_at: string | null
          paid_at: string | null
          refunded_at: string | null
          review_reasons: string[]
          status: Database["public"]["Enums"]["order_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_agorot: number
          cardcom_low_profile_id?: string | null
          cardcom_page_url?: string | null
          cardcom_terminal: number
          cardcom_transaction_id?: string | null
          course_id: string
          course_title: string
          created_at?: string
          currency?: string
          document_number?: string | null
          id?: string
          last_checked_at?: string | null
          needs_review?: boolean
          page_created_at?: string | null
          paid_at?: string | null
          refunded_at?: string | null
          review_reasons?: string[]
          status?: Database["public"]["Enums"]["order_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_agorot?: number
          cardcom_low_profile_id?: string | null
          cardcom_page_url?: string | null
          cardcom_terminal?: number
          cardcom_transaction_id?: string | null
          course_id?: string
          course_title?: string
          created_at?: string
          currency?: string
          document_number?: string | null
          id?: string
          last_checked_at?: string | null
          needs_review?: boolean
          page_created_at?: string | null
          paid_at?: string | null
          refunded_at?: string | null
          review_reasons?: string[]
          status?: Database["public"]["Enums"]["order_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string | null
          id: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: []
      }
      trial_picks: {
        Row: {
          created_at: string
          lesson_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          lesson_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trial_picks_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      videos: {
        Row: {
          asset_id: string | null
          created_at: string
          duration_s: number | null
          error: string | null
          id: string
          lesson_id: string
          playback_id: string | null
          provider: string
          status: Database["public"]["Enums"]["video_status"]
          updated_at: string
          upload_id: string
        }
        ComputedFields: never
        Insert: {
          asset_id?: string | null
          created_at?: string
          duration_s?: number | null
          error?: string | null
          id: string
          lesson_id: string
          playback_id?: string | null
          provider?: string
          status?: Database["public"]["Enums"]["video_status"]
          updated_at?: string
          upload_id: string
        }
        Update: {
          asset_id?: string | null
          created_at?: string
          duration_s?: number | null
          error?: string | null
          id?: string
          lesson_id?: string
          playback_id?: string | null
          provider?: string
          status?: Database["public"]["Enums"]["video_status"]
          updated_at?: string
          upload_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "videos_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_video_status: {
        Args: {
          p_asset_id?: string
          p_duration_s?: number
          p_error?: string
          p_playback_id?: string
          p_status: Database["public"]["Enums"]["video_status"]
          p_video_id: string
        }
        Returns: Database["public"]["Enums"]["video_status"]
      }
      claim_order_check: { Args: { p_order_id: string }; Returns: boolean }
      clear_order_review: { Args: { p_order_id: string }; Returns: undefined }
      confirm_order_payment: {
        Args: {
          p_access_months: number
          p_amount_agorot: number
          p_currency: string
          p_document_number: string
          p_low_profile_id: string
          p_order_id: string
          p_transaction_id: string
        }
        Returns: string
      }
      create_order: {
        Args: { p_course_id: string; p_terminal: number }
        Returns: {
          id: string
          page_url: string
        }[]
      }
      flag_order_malformed: { Args: { p_order_id: string }; Returns: boolean }
      mark_order_refunded: { Args: { p_order_id: string }; Returns: string }
      pick_trial_lesson: { Args: { p_lesson_id: string }; Returns: number }
      set_order_low_profile: {
        Args: {
          p_low_profile_id: string
          p_order_id: string
          p_page_url: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "student" | "admin"
      content_status: "draft" | "published" | "archived"
      entitlement_kind: "trial" | "purchase" | "subscription"
      order_status: "pending" | "paid" | "refunded"
      video_status: "pending" | "ready" | "failed"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: ["student", "admin"],
      content_status: ["draft", "published", "archived"],
      entitlement_kind: ["trial", "purchase", "subscription"],
      order_status: ["pending", "paid", "refunded"],
      video_status: ["pending", "ready", "failed"],
    },
  },
} as const
