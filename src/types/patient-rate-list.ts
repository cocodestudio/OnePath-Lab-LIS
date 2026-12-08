export interface PatientRateListSummary {
  id: number;
  name: string;
  scope?: string;
  description?: string | null;
  is_default?: boolean;
  items_count?: number;
  assigned_users_count?: number;
  assigned_patient_users?: Array<{
    id: number | string;
    name: string;
    lab_name?: string | null;
    email?: string | null;
    phone?: string | null;
    role?: string | null;
    patient_rate_list_id?: number | null;
  }>;
  created_at?: string;
  updated_at?: string;
}

export interface PatientRateItemRow {
  id: string;
  name: string;
  test_code?: string | null;
  default_test_code?: string | null;
  custom_test_code?: string | null;
  is_code_overridden?: boolean;
  category?: string | null;
  description?: string | null;
  tests_count?: number;
  mrp: number;
  b2b_price_default: number;
  custom_price: number | null;
  effective_price: number;
  is_overridden: boolean;
}

export interface AssignableAccountRow {
  id: number | string;
  name: string;
  lab_name?: string | null;
  email?: string | null;
  phone?: string | null;
  role: string;
  status?: string | null;
  is_self: boolean;
  patient_rate_list_id: number | null;
  patient_rate_list_name: string | null;
  allowed_rate_list_ids?: number[];
  allowed_rate_list_names?: string[];
}

export interface AvailablePatientRateList {
  id: number;
  name: string;
  description?: string | null;
  is_default?: boolean;
  rates: Record<string, number>;
  codes?: Record<string, string>;
}

export interface AvailablePatientRateListsPayload {
  default_rate_list_id: number | null;
  rate_lists: AvailablePatientRateList[];
}
