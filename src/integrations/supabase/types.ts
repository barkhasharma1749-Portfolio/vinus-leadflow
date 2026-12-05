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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      campaigns: {
        Row: {
          budget: number | null
          created_at: string
          end_date: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          platform: Database["public"]["Enums"]["lead_source"]
          project_id: string | null
          spend: number | null
          start_date: string | null
        }
        ComputedFields: never
        Insert: {
          budget?: number | null
          created_at?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          platform?: Database["public"]["Enums"]["lead_source"]
          project_id?: string | null
          spend?: number | null
          start_date?: string | null
        }
        Update: {
          budget?: number | null
          created_at?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          platform?: Database["public"]["Enums"]["lead_source"]
          project_id?: string | null
          spend?: number | null
          start_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          booking_amount: number | null
          booking_date: string | null
          city: string | null
          created_at: string
          deal_value: number | null
          email: string | null
          full_name: string
          id: string
          lead_id: string | null
          mobile: string | null
          notes: string | null
          owner_id: string | null
          project_id: string | null
          unit_number: string | null
        }
        ComputedFields: never
        Insert: {
          booking_amount?: number | null
          booking_date?: string | null
          city?: string | null
          created_at?: string
          deal_value?: number | null
          email?: string | null
          full_name: string
          id?: string
          lead_id?: string | null
          mobile?: string | null
          notes?: string | null
          owner_id?: string | null
          project_id?: string | null
          unit_number?: string | null
        }
        Update: {
          booking_amount?: number | null
          booking_date?: string | null
          city?: string | null
          created_at?: string
          deal_value?: number | null
          email?: string | null
          full_name?: string
          id?: string
          lead_id?: string | null
          mobile?: string | null
          notes?: string | null
          owner_id?: string | null
          project_id?: string | null
          unit_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      follow_ups: {
        Row: {
          assigned_to: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          due_at: string
          id: string
          lead_id: string
          notes: string | null
          outcome: string | null
          status: Database["public"]["Enums"]["followup_status"]
          type: Database["public"]["Enums"]["followup_type"]
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          due_at: string
          id?: string
          lead_id: string
          notes?: string | null
          outcome?: string | null
          status?: Database["public"]["Enums"]["followup_status"]
          type?: Database["public"]["Enums"]["followup_type"]
        }
        Update: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          due_at?: string
          id?: string
          lead_id?: string
          notes?: string | null
          outcome?: string | null
          status?: Database["public"]["Enums"]["followup_status"]
          type?: Database["public"]["Enums"]["followup_type"]
        }
        Relationships: [
          {
            foreignKeyName: "follow_ups_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_ups_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_ups_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_events: {
        Row: {
          error: string | null
          external_id: string | null
          id: string
          integration_id: string | null
          lead_id: string | null
          payload: Json | null
          provider: string
          received_at: string
          retry_count: number
          status: string
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          external_id?: string | null
          id?: string
          integration_id?: string | null
          lead_id?: string | null
          payload?: Json | null
          provider: string
          received_at?: string
          retry_count?: number
          status: string
        }
        Update: {
          error?: string | null
          external_id?: string | null
          id?: string
          integration_id?: string | null
          lead_id?: string | null
          payload?: Json | null
          provider?: string
          received_at?: string
          retry_count?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_events_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "lead_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_secrets: {
        Row: {
          integration_id: string
          meta_app_secret: string | null
          meta_page_token: string | null
          meta_user_token: string | null
          updated_at: string
          webhook_secret: string
        }
        ComputedFields: never
        Insert: {
          integration_id: string
          meta_app_secret?: string | null
          meta_page_token?: string | null
          meta_user_token?: string | null
          updated_at?: string
          webhook_secret?: string
        }
        Update: {
          integration_id?: string
          meta_app_secret?: string | null
          meta_page_token?: string | null
          meta_user_token?: string | null
          updated_at?: string
          webhook_secret?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_secrets_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: true
            referencedRelation: "lead_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_activities: {
        Row: {
          actor_id: string | null
          body: string | null
          created_at: string
          id: string
          lead_id: string
          title: string
          type: Database["public"]["Enums"]["activity_type"]
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          id?: string
          lead_id: string
          title: string
          type?: Database["public"]["Enums"]["activity_type"]
        }
        Update: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          id?: string
          lead_id?: string
          title?: string
          type?: Database["public"]["Enums"]["activity_type"]
        }
        Relationships: [
          {
            foreignKeyName: "lead_activities_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_integrations: {
        Row: {
          created_at: string
          default_owner_id: string | null
          enabled: boolean
          field_mapping: NonNullable<Json>
          id: string
          last_error: string | null
          last_error_at: string | null
          last_success_at: string | null
          meta_api_tested_at: string | null
          meta_app_id: string | null
          meta_form_id: string | null
          meta_form_name: string | null
          meta_page_id: string | null
          meta_pages: NonNullable<Json>
          meta_webhook_verified_at: string | null
          name: string
          project_id: string | null
          provider: string
          public_token: string
          source: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_owner_id?: string | null
          enabled?: boolean
          field_mapping?: NonNullable<Json>
          id?: string
          last_error?: string | null
          last_error_at?: string | null
          last_success_at?: string | null
          meta_api_tested_at?: string | null
          meta_app_id?: string | null
          meta_form_id?: string | null
          meta_form_name?: string | null
          meta_page_id?: string | null
          meta_pages?: NonNullable<Json>
          meta_webhook_verified_at?: string | null
          name: string
          project_id?: string | null
          provider: string
          public_token?: string
          source?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          default_owner_id?: string | null
          enabled?: boolean
          field_mapping?: NonNullable<Json>
          id?: string
          last_error?: string | null
          last_error_at?: string | null
          last_success_at?: string | null
          meta_api_tested_at?: string | null
          meta_app_id?: string | null
          meta_form_id?: string | null
          meta_form_name?: string | null
          meta_page_id?: string | null
          meta_pages?: NonNullable<Json>
          meta_webhook_verified_at?: string | null
          name?: string
          project_id?: string | null
          provider?: string
          public_token?: string
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_integrations_default_owner_id_fkey"
            columns: ["default_owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_integrations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          budget_max: number | null
          budget_min: number | null
          campaign_id: string | null
          city: string | null
          configuration: string | null
          created_at: string
          created_by: string | null
          email: string | null
          external_provider: string | null
          external_ref: string | null
          full_name: string
          id: string
          integration_id: string | null
          last_contacted_at: string | null
          lead_code: string
          mobile: string
          next_follow_up_at: string | null
          owner_id: string | null
          possible_duplicate_of: string | null
          project_id: string | null
          property_type: Database["public"]["Enums"]["property_type"] | null
          raw_payload: Json | null
          requirement_notes: string | null
          source: Database["public"]["Enums"]["lead_source"]
          status: Database["public"]["Enums"]["lead_status"]
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          budget_max?: number | null
          budget_min?: number | null
          campaign_id?: string | null
          city?: string | null
          configuration?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          external_provider?: string | null
          external_ref?: string | null
          full_name: string
          id?: string
          integration_id?: string | null
          last_contacted_at?: string | null
          lead_code?: string
          mobile: string
          next_follow_up_at?: string | null
          owner_id?: string | null
          possible_duplicate_of?: string | null
          project_id?: string | null
          property_type?: Database["public"]["Enums"]["property_type"] | null
          raw_payload?: Json | null
          requirement_notes?: string | null
          source?: Database["public"]["Enums"]["lead_source"]
          status?: Database["public"]["Enums"]["lead_status"]
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          budget_max?: number | null
          budget_min?: number | null
          campaign_id?: string | null
          city?: string | null
          configuration?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          external_provider?: string | null
          external_ref?: string | null
          full_name?: string
          id?: string
          integration_id?: string | null
          last_contacted_at?: string | null
          lead_code?: string
          mobile?: string
          next_follow_up_at?: string | null
          owner_id?: string | null
          possible_duplicate_of?: string | null
          project_id?: string | null
          property_type?: Database["public"]["Enums"]["property_type"] | null
          raw_payload?: Json | null
          requirement_notes?: string | null
          source?: Database["public"]["Enums"]["lead_source"]
          status?: Database["public"]["Enums"]["lead_status"]
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "lead_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_possible_duplicate_of_fkey"
            columns: ["possible_duplicate_of"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_oauth_states: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string
          integration_id: string
          redirect_uri: string
          state_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at: string
          integration_id: string
          redirect_uri: string
          state_hash: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string
          integration_id?: string
          redirect_uri?: string
          state_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "meta_oauth_states_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meta_oauth_states_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "lead_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_page_credentials: {
        Row: {
          integration_id: string
          page_access_token: string
          page_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          integration_id: string
          page_access_token: string
          page_id: string
          updated_at?: string
        }
        Update: {
          integration_id?: string
          page_access_token?: string
          page_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meta_page_credentials_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "lead_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          department: string | null
          designation: string | null
          email: string
          full_name: string
          id: string
          is_active: boolean
          manager_id: string | null
          mobile: string | null
          team_role: Database["public"]["Enums"]["app_role"]
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          department?: string | null
          designation?: string | null
          email: string
          full_name: string
          id?: string
          is_active?: boolean
          manager_id?: string | null
          mobile?: string | null
          team_role?: Database["public"]["Enums"]["app_role"]
          user_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          department?: string | null
          designation?: string | null
          email?: string
          full_name?: string
          id?: string
          is_active?: boolean
          manager_id?: string | null
          mobile?: string | null
          team_role?: Database["public"]["Enums"]["app_role"]
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_assignments: {
        Row: {
          created_at: string
          profile_id: string
          project_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          profile_id: string
          project_id: string
        }
        Update: {
          created_at?: string
          profile_id?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_assignments_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_assignments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          amenities: string | null
          area: string | null
          brochure_url: string | null
          city: string | null
          configuration: string | null
          created_at: string
          description: string | null
          developer: string | null
          id: string
          image_url: string | null
          location: string | null
          name: string
          possession: string | null
          price_max: number | null
          price_min: number | null
          property_type: Database["public"]["Enums"]["property_type"]
          rera_number: string | null
          sector: string | null
          state: string | null
          status: Database["public"]["Enums"]["project_status"]
          updated_at: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          amenities?: string | null
          area?: string | null
          brochure_url?: string | null
          city?: string | null
          configuration?: string | null
          created_at?: string
          description?: string | null
          developer?: string | null
          id?: string
          image_url?: string | null
          location?: string | null
          name: string
          possession?: string | null
          price_max?: number | null
          price_min?: number | null
          property_type?: Database["public"]["Enums"]["property_type"]
          rera_number?: string | null
          sector?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          amenities?: string | null
          area?: string | null
          brochure_url?: string | null
          city?: string | null
          configuration?: string | null
          created_at?: string
          description?: string | null
          developer?: string | null
          id?: string
          image_url?: string | null
          location?: string | null
          name?: string
          possession?: string | null
          price_max?: number | null
          price_min?: number | null
          property_type?: Database["public"]["Enums"]["property_type"]
          rera_number?: string | null
          sector?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          updated_at?: string
          website_url?: string | null
        }
        Relationships: []
      }
      site_visits: {
        Row: {
          created_at: string
          created_by: string | null
          feedback: string | null
          id: string
          lead_id: string
          next_action: string | null
          notes: string | null
          pickup_address: string | null
          pickup_required: boolean
          project_id: string | null
          salesperson_id: string | null
          status: Database["public"]["Enums"]["visit_status"]
          visit_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          feedback?: string | null
          id?: string
          lead_id: string
          next_action?: string | null
          notes?: string | null
          pickup_address?: string | null
          pickup_required?: boolean
          project_id?: string | null
          salesperson_id?: string | null
          status?: Database["public"]["Enums"]["visit_status"]
          visit_at: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          feedback?: string | null
          id?: string
          lead_id?: string
          next_action?: string | null
          notes?: string | null
          pickup_address?: string | null
          pickup_required?: boolean
          project_id?: string | null
          salesperson_id?: string | null
          status?: Database["public"]["Enums"]["visit_status"]
          visit_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_visits_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_visits_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_visits_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_visits_salesperson_id_fkey"
            columns: ["salesperson_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_permissions: {
        Row: {
          can_assign: boolean
          can_delete: boolean
          can_export: boolean
          can_import: boolean
          can_manage_team: boolean
          edit_scope: string
          profile_id: string
          updated_at: string
          view_scope: string
        }
        ComputedFields: never
        Insert: {
          can_assign?: boolean
          can_delete?: boolean
          can_export?: boolean
          can_import?: boolean
          can_manage_team?: boolean
          edit_scope?: string
          profile_id: string
          updated_at?: string
          view_scope?: string
        }
        Update: {
          can_assign?: boolean
          can_delete?: boolean
          can_export?: boolean
          can_import?: boolean
          can_manage_team?: boolean
          edit_scope?: string
          profile_id?: string
          updated_at?: string
          view_scope?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_permissions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          date_format: string
          followup_reminders: boolean
          profile_id: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          date_format?: string
          followup_reminders?: boolean
          profile_id: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          date_format?: string
          followup_reminders?: boolean
          profile_id?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_settings_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_role_default_permissions: {
        Args: {
          _profile: string
          _role: Database["public"]["Enums"]["app_role"]
        }
        Returns: undefined
      }
      can_edit_lead: { Args: { _owner: string }; Returns: boolean }
      can_view_all_leads: { Args: Record<PropertyKey, never>; Returns: boolean }
      can_view_lead: { Args: { _owner: string }; Returns: boolean }
      consume_meta_oauth_state: {
        Args: { _state_hash: string }
        Returns: {
          created_by: string
          integration_id: string
          redirect_uri: string
        }[]
      }
      current_profile_id: { Args: Record<PropertyKey, never>; Returns: string }
      get_my_profile: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string | null
          created_at: string
          department: string | null
          designation: string | null
          email: string
          full_name: string
          id: string
          is_active: boolean
          manager_id: string | null
          mobile: string | null
          team_role: Database["public"]["Enums"]["app_role"]
          user_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_team_contacts: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          id: string
          mobile: string
        }[]
      }
      has_perm: { Args: { _perm: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_active_member: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_admin_like: { Args: Record<PropertyKey, never>; Returns: boolean }
      lead_scope_allows: {
        Args: { _owner: string; _scope: string }
        Returns: boolean
      }
      project_link_counts: {
        Args: { _project: string }
        Returns: {
          leads: number
          visits: number
        }[]
      }
    }
    Enums: {
      activity_type:
        | "created"
        | "status_change"
        | "assignment"
        | "note"
        | "call_note"
        | "whatsapp_note"
        | "follow_up"
        | "site_visit"
        | "update"
        | "task"
        | "edited"
      app_role:
        | "admin"
        | "sales_manager"
        | "sales_executive"
        | "marketing"
        | "director"
        | "hr"
      followup_status:
        | "pending"
        | "completed"
        | "missed"
        | "rescheduled"
        | "cancelled"
      followup_type:
        | "call"
        | "whatsapp"
        | "email"
        | "meeting"
        | "site_visit"
        | "other"
      lead_source:
        | "meta_ads"
        | "google_ads"
        | "website"
        | "whatsapp"
        | "organic"
        | "referral"
        | "property_portal"
        | "walk_in"
        | "calling"
        | "other"
        | "facebook_ads"
        | "instagram_ads"
      lead_status:
        | "new"
        | "contacted"
        | "qualified"
        | "interested"
        | "site_visit_planned"
        | "site_visit_done"
        | "negotiation"
        | "booking"
        | "closed_won"
        | "lost"
        | "not_interested"
        | "wrong_number"
        | "duplicate"
        | "future_requirement"
      project_status:
        | "upcoming"
        | "under_construction"
        | "ready_to_move"
        | "sold_out"
        | "on_hold"
        | "active"
        | "inactive"
        | "completed"
      property_type:
        | "residential"
        | "commercial"
        | "plots"
        | "farmhouse"
        | "investment"
      visit_status:
        | "planned"
        | "confirmed"
        | "completed"
        | "cancelled"
        | "rescheduled"
        | "no_show"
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
      activity_type: [
        "created",
        "status_change",
        "assignment",
        "note",
        "call_note",
        "whatsapp_note",
        "follow_up",
        "site_visit",
        "update",
        "task",
        "edited",
      ],
      app_role: [
        "admin",
        "sales_manager",
        "sales_executive",
        "marketing",
        "director",
        "hr",
      ],
      followup_status: [
        "pending",
        "completed",
        "missed",
        "rescheduled",
        "cancelled",
      ],
      followup_type: [
        "call",
        "whatsapp",
        "email",
        "meeting",
        "site_visit",
        "other",
      ],
      lead_source: [
        "meta_ads",
        "google_ads",
        "website",
        "whatsapp",
        "organic",
        "referral",
        "property_portal",
        "walk_in",
        "calling",
        "other",
        "facebook_ads",
        "instagram_ads",
      ],
      lead_status: [
        "new",
        "contacted",
        "qualified",
        "interested",
        "site_visit_planned",
        "site_visit_done",
        "negotiation",
        "booking",
        "closed_won",
        "lost",
        "not_interested",
        "wrong_number",
        "duplicate",
        "future_requirement",
      ],
      project_status: [
        "upcoming",
        "under_construction",
        "ready_to_move",
        "sold_out",
        "on_hold",
        "active",
        "inactive",
        "completed",
      ],
      property_type: [
        "residential",
        "commercial",
        "plots",
        "farmhouse",
        "investment",
      ],
      visit_status: [
        "planned",
        "confirmed",
        "completed",
        "cancelled",
        "rescheduled",
        "no_show",
      ],
    },
  },
} as const
