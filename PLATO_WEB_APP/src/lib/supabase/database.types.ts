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
  public: {
    Tables: {
      academic_practice_runs: {
        Row: {
          id: string
          student_id: string
          subject: string
          difficulty: string
          questions: Json
          answers: Json | null
          correct_count: number | null
          created_at: string
          completed_at: string | null
        }
        Insert: { student_id: string; subject: string; difficulty: string; questions: Json }
        Update: { answers: Json; correct_count: number; completed_at: string }
        Relationships: []
      }
      application_status_history: {
        Row: {
          application_id: string
          changed_by: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["application_status"] | null
          id: number
          note: string | null
          to_status: Database["public"]["Enums"]["application_status"]
        }
        Insert: {
          application_id: string
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["application_status"] | null
          id?: never
          note?: string | null
          to_status: Database["public"]["Enums"]["application_status"]
        }
        Update: {
          application_id?: string
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["application_status"] | null
          id?: never
          note?: string | null
          to_status?: Database["public"]["Enums"]["application_status"]
        }
        Relationships: [
          {
            foreignKeyName: "application_status_history_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "application_status_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      applications: {
        Row: {
          academics_snapshot: Json
          applied_at: string
          cover_note: string | null
          id: string
          job_id: string
          plato_recommended: boolean
          resume_path: string
          scheduled_at: string | null
          status: Database["public"]["Enums"]["application_status"]
          status_changed_at: string
          student_id: string
        }
        Insert: {
          academics_snapshot: Json
          applied_at?: string
          cover_note?: string | null
          id?: string
          job_id: string
          plato_recommended?: boolean
          resume_path: string
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          status_changed_at?: string
          student_id: string
        }
        Update: {
          academics_snapshot?: Json
          applied_at?: string
          cover_note?: string | null
          id?: string
          job_id?: string
          plato_recommended?: boolean
          resume_path?: string
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          status_changed_at?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          actor_type: string
          after: Json | null
          before: Json | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: number
          ip: unknown
          reason: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          actor_type: string
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: never
          ip?: unknown
          reason?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_type?: string
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: never
          ip?: unknown
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          contact_person: Json
          created_at: string
          created_by: string | null
          email_domain: string | null
          id: string
          name: string
          official_email: string
          registration_details: Json
          rejection_reason: string | null
          status: Database["public"]["Enums"]["approval_status"]
          updated_at: string
          verified_at: string | null
          verified_by: string | null
          website: string | null
        }
        Insert: {
          contact_person?: Json
          created_at?: string
          created_by?: string | null
          email_domain?: string | null
          id?: string
          name: string
          official_email: string
          registration_details?: Json
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
          website?: string | null
        }
        Update: {
          contact_person?: Json
          created_at?: string
          created_by?: string | null
          email_domain?: string | null
          id?: string
          name?: string
          official_email?: string
          registration_details?: Json
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "companies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companies_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      company_members: {
        Row: {
          added_by: string | null
          company_id: string
          created_at: string
          id: string
          role: Database["public"]["Enums"]["company_role"]
          user_id: string
        }
        Insert: {
          added_by?: string | null
          company_id: string
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["company_role"]
          user_id: string
        }
        Update: {
          added_by?: string | null
          company_id?: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["company_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_members_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_members_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_registrations: {
        Row: {
          cancelled_at: string | null
          event_id: string
          id: string
          registered_at: string
          status: Database["public"]["Enums"]["registration_status"]
          student_id: string
        }
        Insert: {
          cancelled_at?: string | null
          event_id: string
          id?: string
          registered_at?: string
          status?: Database["public"]["Enums"]["registration_status"]
          student_id: string
        }
        Update: {
          cancelled_at?: string | null
          event_id?: string
          id?: string
          registered_at?: string
          status?: Database["public"]["Enums"]["registration_status"]
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_results: {
        Row: {
          created_at: string
          event_id: string
          id: string
          rank: number | null
          remarks: string | null
          score: number | null
          student_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          rank?: number | null
          remarks?: string | null
          score?: number | null
          student_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          rank?: number | null
          remarks?: string | null
          score?: number | null
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_results_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_results_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          stay_minutes: number
          capacity: number | null
          created_at: string
          created_by: string | null
          description: string
          domains: string[]
          ends_at: string
          id: string
          join_url: string | null
          kind: Database["public"]["Enums"]["event_kind"]
          location: string | null
          mode: string
          owner_id: string | null
          owner_type: Database["public"]["Enums"]["event_owner_type"]
          recurrence: string | null
          registered_count: number
          registration_closes_at: string
          results_published_at: string | null
          starts_at: string
          status: Database["public"]["Enums"]["event_status"]
          title: string
          updated_at: string
        }
        Insert: {
          stay_minutes?: number
          capacity?: number | null
          created_at?: string
          created_by?: string | null
          description?: string
          domains?: string[]
          ends_at: string
          id?: string
          join_url?: string | null
          kind?: Database["public"]["Enums"]["event_kind"]
          location?: string | null
          mode?: string
          owner_id?: string | null
          owner_type?: Database["public"]["Enums"]["event_owner_type"]
          recurrence?: string | null
          registered_count?: number
          registration_closes_at: string
          results_published_at?: string | null
          starts_at: string
          status?: Database["public"]["Enums"]["event_status"]
          title: string
          updated_at?: string
        }
        Update: {
          stay_minutes?: number
          capacity?: number | null
          created_at?: string
          created_by?: string | null
          description?: string
          domains?: string[]
          ends_at?: string
          id?: string
          join_url?: string | null
          kind?: Database["public"]["Enums"]["event_kind"]
          location?: string | null
          mode?: string
          owner_id?: string | null
          owner_type?: Database["public"]["Enums"]["event_owner_type"]
          recurrence?: string | null
          registered_count?: number
          registration_closes_at?: string
          results_published_at?: string | null
          starts_at?: string
          status?: Database["public"]["Enums"]["event_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      external_profiles: {
        Row: {
          created_at: string
          handle: string
          last_checked_at: string | null
          last_fetched_at: string | null
          platform: string
          stats: Json | null
          student_id: string
          verified_at: string | null
          verify_token: string
        }
        Insert: {
          created_at?: string
          handle: string
          last_checked_at?: string | null
          last_fetched_at?: string | null
          platform: string
          stats?: Json | null
          student_id: string
          verified_at?: string | null
          verify_token?: string
        }
        Update: {
          created_at?: string
          handle?: string
          last_checked_at?: string | null
          last_fetched_at?: string | null
          platform?: string
          stats?: Json | null
          student_id?: string
          verified_at?: string | null
          verify_token?: string
        }
        Relationships: [
          {
            foreignKeyName: "external_profiles_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          followee_id: string
          follower_id: string
        }
        Insert: {
          created_at?: string
          followee_id: string
          follower_id: string
        }
        Update: {
          created_at?: string
          followee_id?: string
          follower_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_followee_id_fkey"
            columns: ["followee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          accepts_plato_recommendations: boolean
          allowed_colleges: string[] | null
          allowed_departments: string[] | null
          apply_deadline: string
          assessment_type: string | null
          company_id: string
          created_at: string
          created_by: string | null
          ctc_max_lpa: number | null
          ctc_min_lpa: number | null
          description: string
          domains: string[]
          employment_type: string
          graduation_years: number[] | null
          id: string
          location: string | null
          max_backlogs: number | null
          min_cgpa: number | null
          status: Database["public"]["Enums"]["job_status"]
          title: string
          updated_at: string
          work_mode: string
        }
        Insert: {
          accepts_plato_recommendations?: boolean
          allowed_colleges?: string[] | null
          allowed_departments?: string[] | null
          apply_deadline: string
          assessment_type?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          ctc_max_lpa?: number | null
          ctc_min_lpa?: number | null
          description?: string
          domains?: string[]
          employment_type?: string
          graduation_years?: number[] | null
          id?: string
          location?: string | null
          max_backlogs?: number | null
          min_cgpa?: number | null
          status?: Database["public"]["Enums"]["job_status"]
          title: string
          updated_at?: string
          work_mode?: string
        }
        Update: {
          accepts_plato_recommendations?: boolean
          allowed_colleges?: string[] | null
          allowed_departments?: string[] | null
          apply_deadline?: string
          assessment_type?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          ctc_max_lpa?: number | null
          ctc_min_lpa?: number | null
          description?: string
          domains?: string[]
          employment_type?: string
          graduation_years?: number[] | null
          id?: string
          location?: string | null
          max_backlogs?: number | null
          min_cgpa?: number | null
          status?: Database["public"]["Enums"]["job_status"]
          title?: string
          updated_at?: string
          work_mode?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      join_code_attempts: {
        Row: {
          created_at: string
          id: number
          ip: unknown
          success: boolean
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: never
          ip?: unknown
          success: boolean
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: never
          ip?: unknown
          success?: boolean
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "join_code_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_progress: {
        Row: {
          completed_at: string
          lesson_id: string
          source: string
          student_id: string
        }
        Insert: {
          completed_at?: string
          lesson_id: string
          source?: string
          student_id: string
        }
        Update: {
          completed_at?: string
          lesson_id?: string
          source?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "roadmap_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          category: string
          email: boolean
          in_app: boolean
          user_id: string
        }
        Insert: {
          category: string
          email?: boolean
          in_app?: boolean
          user_id: string
        }
        Update: {
          category?: string
          email?: boolean
          in_app?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          category: string
          created_at: string
          dedupe_key: string
          email_status: string
          id: string
          link: string | null
          read_at: string | null
          show_in_app: boolean
          title: string
          user_id: string
        }
        Insert: {
          body?: string
          category: string
          created_at?: string
          dedupe_key: string
          email_status?: string
          id?: string
          link?: string | null
          read_at?: string | null
          show_in_app?: boolean
          title: string
          user_id: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          dedupe_key?: string
          email_status?: string
          id?: string
          link?: string | null
          read_at?: string | null
          show_in_app?: boolean
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      org_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          organization_id: string
          revoked_at: string | null
          role: Database["public"]["Enums"]["org_role"]
          token_hash: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          organization_id: string
          revoked_at?: string | null
          role: Database["public"]["Enums"]["org_role"]
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          organization_id?: string
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["org_role"]
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_invites_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_invites_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_invites_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_members: {
        Row: {
          added_by: string | null
          created_at: string
          id: string
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        Insert: {
          added_by?: string | null
          created_at?: string
          id?: string
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          id?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_members_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          contact_person: Json
          created_at: string
          created_by: string | null
          id: string
          name: string
          official_email: string
          registration_details: Json
          rejection_reason: string | null
          status: Database["public"]["Enums"]["approval_status"]
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          contact_person?: Json
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          official_email: string
          registration_details?: Json
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          contact_person?: Json
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          official_email?: string
          registration_details?: Json
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organizations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organizations_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_type: Database["public"]["Enums"]["account_type"]
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          role_confirmed_at: string | null
          show_on_leaderboards: boolean
          timezone: string
          updated_at: string
        }
        Insert: {
          account_type?: Database["public"]["Enums"]["account_type"]
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          role_confirmed_at?: string | null
          show_on_leaderboards?: boolean
          timezone?: string
          updated_at?: string
        }
        Update: {
          account_type?: Database["public"]["Enums"]["account_type"]
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          role_confirmed_at?: string | null
          show_on_leaderboards?: boolean
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      questions: {
        Row: {
          correct_index: number
          created_at: string
          created_by: string | null
          difficulty: string
          explanation: string
          id: string
          options: string[]
          prompt: string
          source: Database["public"]["Enums"]["question_source"]
          topic_id: string
          validation_status: Database["public"]["Enums"]["question_validation"]
        }
        Insert: {
          correct_index: number
          created_at?: string
          created_by?: string | null
          difficulty?: string
          explanation: string
          id?: string
          options: string[]
          prompt: string
          source: Database["public"]["Enums"]["question_source"]
          topic_id: string
          validation_status?: Database["public"]["Enums"]["question_validation"]
        }
        Update: {
          correct_index?: number
          created_at?: string
          created_by?: string | null
          difficulty?: string
          explanation?: string
          id?: string
          options?: string[]
          prompt?: string
          source?: Database["public"]["Enums"]["question_source"]
          topic_id?: string
          validation_status?: Database["public"]["Enums"]["question_validation"]
        }
        Relationships: [
          {
            foreignKeyName: "questions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questions_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmap_lessons: {
        Row: {
          est_minutes: number
          id: string
          is_optional: boolean
          key_points: string[]
          milestone_id: string
          position: number
          resources: Json
          subtopics: string[]
          summary: string
          title: string
          topic_id: string
        }
        Insert: {
          est_minutes: number
          id?: string
          is_optional?: boolean
          key_points?: string[]
          milestone_id: string
          position: number
          resources?: Json
          subtopics?: string[]
          summary: string
          title: string
          topic_id: string
        }
        Update: {
          est_minutes?: number
          id?: string
          is_optional?: boolean
          key_points?: string[]
          milestone_id?: string
          position?: number
          resources?: Json
          subtopics?: string[]
          summary?: string
          title?: string
          topic_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_lessons_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "roadmap_milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roadmap_lessons_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmap_milestones: {
        Row: {
          description: string
          id: string
          position: number
          roadmap_id: string
          title: string
        }
        Insert: {
          description: string
          id?: string
          position: number
          roadmap_id: string
          title: string
        }
        Update: {
          description?: string
          id?: string
          position?: number
          roadmap_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_milestones_roadmap_id_fkey"
            columns: ["roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmaps: {
        Row: {
          created_at: string
          description: string
          domain: string
          id: string
          is_published: boolean
          slug: string
          title: string
        }
        Insert: {
          created_at?: string
          description: string
          domain: string
          id?: string
          is_published?: boolean
          slug: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string
          domain?: string
          id?: string
          is_published?: boolean
          slug?: string
          title?: string
        }
        Relationships: []
      }
      skill_badge_applications: {
        Row: {
          applied_at: string
          badge_slug: string
          id: string
          status: string
          student_id: string
          updated_at: string
        }
        Insert: {
          applied_at?: string
          badge_slug: string
          id?: string
          status?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          applied_at?: string
          badge_slug?: string
          id?: string
          status?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "skill_badge_applications_badge_slug_fkey"
            columns: ["badge_slug"]
            isOneToOne: false
            referencedRelation: "skill_badges"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "skill_badge_applications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      skill_badges: {
        Row: {
          description: string
          icon: string
          is_active: boolean
          minutes: number
          name: string
          pass_percent: number
          question_count: number
          roadmap_slug: string | null
          slug: string
          sort: number
          topic_ids: string[]
        }
        Insert: {
          description: string
          icon: string
          is_active?: boolean
          minutes: number
          name: string
          pass_percent: number
          question_count: number
          roadmap_slug?: string | null
          slug: string
          sort?: number
          topic_ids?: string[]
        }
        Update: {
          description?: string
          icon?: string
          is_active?: boolean
          minutes?: number
          name?: string
          pass_percent?: number
          question_count?: number
          roadmap_slug?: string | null
          slug?: string
          sort?: number
          topic_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "skill_badges_roadmap_slug_fkey"
            columns: ["roadmap_slug"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["slug"]
          },
        ]
      }
      student_academics: {
        Row: {
          backlogs: number
          cgpa: number
          created_at: string
          department: string
          email: string | null
          graduation_date: string
          id: string
          legal_name: string
          organization_id: string | null
          status: Database["public"]["Enums"]["academic_status"]
          updated_at: string
          user_id: string | null
          usn: string | null
          verified_at: string | null
          verified_by: string | null
          verified_by_type: Database["public"]["Enums"]["verifier_type"] | null
        }
        Insert: {
          backlogs?: number
          cgpa: number
          created_at?: string
          department: string
          email?: string | null
          graduation_date: string
          id?: string
          legal_name: string
          organization_id?: string | null
          status: Database["public"]["Enums"]["academic_status"]
          updated_at?: string
          user_id?: string | null
          usn?: string | null
          verified_at?: string | null
          verified_by?: string | null
          verified_by_type?: Database["public"]["Enums"]["verifier_type"] | null
        }
        Update: {
          backlogs?: number
          cgpa?: number
          created_at?: string
          department?: string
          email?: string | null
          graduation_date?: string
          id?: string
          legal_name?: string
          organization_id?: string | null
          status?: Database["public"]["Enums"]["academic_status"]
          updated_at?: string
          user_id?: string | null
          usn?: string | null
          verified_at?: string | null
          verified_by?: string | null
          verified_by_type?: Database["public"]["Enums"]["verifier_type"] | null
        }
        Relationships: [
          {
            foreignKeyName: "student_academics_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_academics_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_academics_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_affiliations: {
        Row: {
          ended_at: string | null
          ended_reason: string | null
          graduated_at: string | null
          id: string
          organization_id: string
          started_at: string
          status: Database["public"]["Enums"]["affiliation_status"]
          student_id: string
        }
        Insert: {
          ended_at?: string | null
          ended_reason?: string | null
          graduated_at?: string | null
          id?: string
          organization_id: string
          started_at?: string
          status?: Database["public"]["Enums"]["affiliation_status"]
          student_id: string
        }
        Update: {
          ended_at?: string | null
          ended_reason?: string | null
          graduated_at?: string | null
          id?: string
          organization_id?: string
          started_at?: string
          status?: Database["public"]["Enums"]["affiliation_status"]
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_affiliations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_affiliations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_consents: {
        Row: {
          granted_at: string
          grantee_id: string
          grantee_type: string
          id: string
          revoked_at: string | null
          scope: string
          student_id: string
        }
        Insert: {
          granted_at?: string
          grantee_id: string
          grantee_type: string
          id?: string
          revoked_at?: string | null
          scope: string
          student_id: string
        }
        Update: {
          granted_at?: string
          grantee_id?: string
          grantee_type?: string
          id?: string
          revoked_at?: string | null
          scope?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_consents_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_join_codes: {
        Row: {
          academic_record_id: string
          attempt_count: number
          code_hash: string
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          organization_id: string
          revoked_at: string | null
          used_at: string | null
          used_by: string | null
        }
        Insert: {
          academic_record_id: string
          attempt_count?: number
          code_hash: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          organization_id: string
          revoked_at?: string | null
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          academic_record_id?: string
          attempt_count?: number
          code_hash?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          organization_id?: string
          revoked_at?: string | null
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_join_codes_academic_record_id_fkey"
            columns: ["academic_record_id"]
            isOneToOne: false
            referencedRelation: "student_academics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_join_codes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_join_codes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_join_codes_used_by_fkey"
            columns: ["used_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_profiles: {
        Row: {
          career_prefs: Json
          contact_email: string | null
          created_at: string
          domain_interests: string[]
          headline: string | null
          links: Json
          onboarded_at: string | null
          phone: string | null
          resume_path: string | null
          skills: string[]
          updated_at: string
          user_id: string
        }
        Insert: {
          career_prefs?: Json
          contact_email?: string | null
          created_at?: string
          domain_interests?: string[]
          headline?: string | null
          links?: Json
          onboarded_at?: string | null
          phone?: string | null
          resume_path?: string | null
          skills?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          career_prefs?: Json
          contact_email?: string | null
          created_at?: string
          domain_interests?: string[]
          headline?: string | null
          links?: Json
          onboarded_at?: string | null
          phone?: string | null
          resume_path?: string | null
          skills?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_roadmaps: {
        Row: {
          roadmap_id: string
          started_at: string
          status: string
          student_id: string
        }
        Insert: {
          roadmap_id: string
          started_at?: string
          status?: string
          student_id: string
        }
        Update: {
          roadmap_id?: string
          started_at?: string
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_roadmaps_roadmap_id_fkey"
            columns: ["roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_roadmaps_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_target_companies: {
        Row: {
          assessment_type: string | null
          company_id: string | null
          company_name: string
          created_at: string
          id: string
          role: string | null
          student_id: string
          target_date: string | null
        }
        Insert: {
          assessment_type?: string | null
          company_id?: string | null
          company_name: string
          created_at?: string
          id?: string
          role?: string | null
          student_id: string
          target_date?: string | null
        }
        Update: {
          assessment_type?: string | null
          company_id?: string | null
          company_name?: string
          created_at?: string
          id?: string
          role?: string | null
          student_id?: string
          target_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_target_companies_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_target_companies_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_check_attempts: {
        Row: {
          answers: Json
          created_at: string
          id: string
          passed: boolean
          score: number
          student_id: string
          topic_id: string
          total: number
        }
        Insert: {
          answers: Json
          created_at?: string
          id?: string
          passed: boolean
          score: number
          student_id: string
          topic_id: string
          total: number
        }
        Update: {
          answers?: Json
          created_at?: string
          id?: string
          passed?: boolean
          score?: number
          student_id?: string
          topic_id?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "topic_check_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_check_attempts_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_mastery: {
        Row: {
          last_source: string
          score: number
          signals: number
          student_id: string
          topic_id: string
          updated_at: string
        }
        Insert: {
          last_source: string
          score: number
          signals?: number
          student_id: string
          topic_id: string
          updated_at?: string
        }
        Update: {
          last_source?: string
          score?: number
          signals?: number
          student_id?: string
          topic_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "topic_mastery_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_mastery_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      topics: {
        Row: {
          description: string | null
          domain: string
          id: string
          name: string
          parent_id: string | null
        }
        Insert: {
          description?: string | null
          domain: string
          id: string
          name: string
          parent_id?: string | null
        }
        Update: {
          description?: string | null
          domain?: string
          id?: string
          name?: string
          parent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "topics_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      verification_documents: {
        Row: {
          created_at: string
          doc_type: string
          id: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewer: string | null
          status: Database["public"]["Enums"]["document_status"]
          storage_path: string
          student_id: string
        }
        Insert: {
          created_at?: string
          doc_type: string
          id?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewer?: string | null
          status?: Database["public"]["Enums"]["document_status"]
          storage_path: string
          student_id: string
        }
        Update: {
          created_at?: string
          doc_type?: string
          id?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewer?: string | null
          status?: Database["public"]["Enums"]["document_status"]
          storage_path?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_documents_reviewer_fkey"
            columns: ["reviewer"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verification_documents_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      xp_ledger: {
        Row: {
          activity_type: string
          created_at: string
          day: string
          id: number
          points: number
          ref_id: string
          ref_type: string
          user_id: string
        }
        Insert: {
          activity_type: string
          created_at?: string
          day: string
          id?: never
          points: number
          ref_id: string
          ref_type: string
          user_id: string
        }
        Update: {
          activity_type?: string
          created_at?: string
          day?: string
          id?: never
          points?: number
          ref_id?: string
          ref_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "xp_ledger_activity_type_fkey"
            columns: ["activity_type"]
            isOneToOne: false
            referencedRelation: "xp_rules"
            referencedColumns: ["activity_type"]
          },
          {
            foreignKeyName: "xp_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      xp_rules: {
        Row: {
          activity_type: string
          counts_for_streak: boolean
          daily_cap: number
          description: string
          points: number
        }
        Insert: {
          activity_type: string
          counts_for_streak?: boolean
          daily_cap: number
          description: string
          points: number
        }
        Update: {
          activity_type?: string
          counts_for_streak?: boolean
          daily_cap?: number
          description?: string
          points?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      clear_study_plan_day: { Args: { p_plan_id: string; p_day: string }; Returns: Json }
      refresh_study_plans: { Args: never; Returns: undefined }
      reset_voice_interview_limit: { Args: never; Returns: undefined }
      coding_test_mode: { Args: { p_enabled?: boolean }; Returns: boolean }
      dashboard_insights: { Args: { p_org?: string }; Returns: Json }
      discover_students: { Args: { p_query?: string; p_user?: string; p_offset?: number }; Returns: Json }
      company_talent: { Args: { p_company: string }; Returns: Json }
      save_industry_targets: { Args: { p_company: string; p_targets: Json }; Returns: undefined }
      save_talent: { Args: { p_company: string; p_student: string; p_save: boolean }; Returns: undefined }
      recruitment_visibility: { Args: { p_visible?: boolean }; Returns: boolean }
      accept_my_org_invite: { Args: { p_invite: string }; Returns: Json }
      accept_org_invite: { Args: { p_token: string }; Returns: Json }
      apply_to_job: {
        Args: {
          p_consent: boolean
          p_cover_note: string
          p_job_id: string
          p_resume_path: string
        }
        Returns: Json
      }
      audit_write: {
        Args: {
          p_action: string
          p_after?: Json
          p_before?: Json
          p_entity_id: string
          p_entity_type: string
          p_reason?: string
        }
        Returns: undefined
      }
      cancel_event_registration: { Args: { p_event_id: string }; Returns: Json }
      confirm_account_type: {
        Args: { p_type: Database["public"]["Enums"]["account_type"] }
        Returns: undefined
      }
      create_org_invite: {
        Args: {
          p_email: string
          p_org: string
          p_role: Database["public"]["Enums"]["org_role"]
        }
        Returns: Json
      }
      import_student_roster: {
        Args: { p_org: string; p_reason?: string; p_rows: Json }
        Returns: Json
      }
      leaderboard: {
        Args: { p_board: string; p_limit?: number; p_metric: string }
        Returns: {
          avatar_url: string
          current_streak: number
          display_name: string
          is_me: boolean
          level: number
          longest_streak: number
          rank: number
          user_id: string
          xp: number
        }[]
      }
      my_job_eligibility: { Args: { p_job_id: string }; Returns: Json }
      my_org_invites: {
        Args: never
        Returns: {
          expires_at: string
          id: string
          organization_name: string
          role: Database["public"]["Enums"]["org_role"]
        }[]
      }
      my_xp_summary: { Args: never; Returns: Json }
      organization_directory: {
        Args: never
        Returns: {
          city: string
          id: string
          name: string
          state: string
        }[]
      }
      public_profile_card: { Args: { p_user: string }; Returns: Json }
      redeem_join_code: { Args: { p_code: string }; Returns: Json }
      redeem_join_code_for: {
        Args: { p_code: string; p_org: string }
        Returns: Json
      }
      regenerate_join_code: { Args: { p_record: string }; Returns: Json }
      create_assessment_event: { Args: { details: Json; questions: Json }; Returns: string }
      desktop_exam: { Args: { op: string; credential: string; payload: Json }; Returns: Json }
      register_for_event: { Args: { p_event_id: string }; Returns: Json }
      request_ip: { Args: never; Returns: unknown }
      review_verification_document: {
        Args: {
          p_decision: Database["public"]["Enums"]["document_status"]
          p_document_id: string
          p_reason?: string
        }
        Returns: undefined
      }
      revoke_join_code: { Args: { p_record: string }; Returns: Json }
      revoke_org_invite: { Args: { p_invite: string }; Returns: Json }
      set_affiliation_status: {
        Args: {
          p_affiliation: string
          p_reason?: string
          p_status: Database["public"]["Enums"]["affiliation_status"]
        }
        Returns: Json
      }
      set_application_status: {
        Args: {
          p_application_id: string
          p_note?: string
          p_scheduled_at?: string
          p_status: Database["public"]["Enums"]["application_status"]
        }
        Returns: Json
      }
      student_record_history: {
        Args: { p_record: string }
        Returns: {
          action: string
          actor_type: string
          after: Json
          before: Json
          created_at: string
          reason: string
        }[]
      }
      submit_topic_check: {
        Args: { p_answers: Json; p_topic: string }
        Returns: Json
      }
      submit_verification_document: {
        Args: { p_doc_type: string; p_storage_path: string }
        Returns: string
      }
      topic_check: {
        Args: { p_topic: string }
        Returns: {
          id: string
          options: Json
          prompt: string
        }[]
      }
      update_student_record: {
        Args: {
          p_backlogs: number
          p_cgpa: number
          p_department: string
          p_email: string
          p_graduation_date: string
          p_legal_name: string
          p_reason?: string
          p_record: string
        }
        Returns: Json
      }
      withdraw_application: {
        Args: { p_application_id: string }
        Returns: Json
      }
      xp_level: { Args: { p_xp: number }; Returns: number }
    }
    Enums: {
      academic_status: "invited" | "self_reported" | "pending" | "verified"
      account_type: "student" | "org_staff" | "company_staff" | "platform_admin"
      affiliation_status: "active" | "graduated" | "ended"
      application_status:
        | "applied"
        | "shortlisted"
        | "assessment"
        | "interview"
        | "selected"
        | "rejected"
        | "withdrawn"
      approval_status: "pending" | "approved" | "rejected" | "suspended"
      company_role: "admin" | "recruiter"
      document_status: "pending" | "approved" | "rejected"
      event_kind: "mcq_contest" | "mock_session" | "other"
      event_owner_type: "platform" | "org" | "company"
      event_status: "draft" | "published" | "cancelled"
      job_status: "draft" | "open" | "closed"
      org_role: "registrar" | "placement_officer"
      question_source: "verified" | "ai_generated"
      question_validation: "pending" | "validated" | "rejected"
      registration_status: "registered" | "cancelled"
      verifier_type: "registrar" | "platform_admin"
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
      academic_status: ["invited", "self_reported", "pending", "verified"],
      account_type: ["student", "org_staff", "company_staff", "platform_admin"],
      affiliation_status: ["active", "graduated", "ended"],
      application_status: [
        "applied",
        "shortlisted",
        "assessment",
        "interview",
        "selected",
        "rejected",
        "withdrawn",
      ],
      approval_status: ["pending", "approved", "rejected", "suspended"],
      company_role: ["admin", "recruiter"],
      document_status: ["pending", "approved", "rejected"],
      event_kind: ["mcq_contest", "mock_session", "other"],
      event_owner_type: ["platform", "org", "company"],
      event_status: ["draft", "published", "cancelled"],
      job_status: ["draft", "open", "closed"],
      org_role: ["registrar", "placement_officer"],
      question_source: ["verified", "ai_generated"],
      question_validation: ["pending", "validated", "rejected"],
      registration_status: ["registered", "cancelled"],
      verifier_type: ["registrar", "platform_admin"],
    },
  },
} as const
