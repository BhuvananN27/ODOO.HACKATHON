export type Role = 'OWNER' | 'MANAGER' | 'OPERATOR' | 'MECHANIC' | 'FARMER' | 'SARPANCH';

export interface User {
  id: string;
  name: string;
  phone: string;
  email?: string;
  role: Role;
  language: 'hi' | 'en';
}

export interface Village {
  id: string;
  name: string;
  district: string;
  lat: number;
  lng: number;
}

export interface Product {
  id: string;
  code: string;
  name: string;
  name_hi: string;
  billing_unit: 'HOUR' | 'ACRE' | 'DAY';
  base_rate_paise: number;
  requires_machine_type?: string | null;
  requires_implement_type?: string | null;
  acres_per_hour: number;
  setup_buffer_minutes: number;
}

export interface Implement {
  id: string;
  code: string;
  name: string;
  type: string;
  status: string;
}

export interface Operator {
  id: string;
  name: string;
  phone: string;
  status: string;
  pay_rate_paise_per_hour: number;
  shift_start_hour: number;
  shift_end_hour: number;
}

export interface MetaData {
  villages: Village[];
  products: Product[];
  implements: Implement[];
  operators: Operator[];
  bigha_factor: number;
  gst_rate: number;
}

export interface APIError {
  code: string;
  message: string;
  details?: any;
}
