export interface ApiError {
  error: string;
  message: string;
  statusCode: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    per_page: number;
    has_next: boolean;
    next_cursor?: string;
  };
}

export interface PresignedUploadResponse {
  upload_url: string;
  storage_path: string;
  token: string;
}

export interface CreateTattooRequest {
  title?: string;
  description?: string;
  artist_name?: string;
  artist_user_id?: string;
  studio_name?: string;
  body_location: string;
  body_side?: string;
  style: string;
  color_type: string;
  session_date?: string;
  session_number?: number;
  is_healed?: boolean;
  is_finished?: boolean;
  visibility?: string;
  tags?: string[];
  cover_image_storage_path: string;
  image_storage_paths: string[];
}

export interface UpdateTattooRequest {
  title?: string;
  description?: string;
  artist_name?: string;
  artist_user_id?: string;
  studio_name?: string;
  body_location?: string;
  body_side?: string;
  style?: string;
  color_type?: string;
  session_date?: string;
  session_number?: number;
  is_healed?: boolean;
  is_finished?: boolean;
  visibility?: string;
  tags?: string[];
}

export interface CreateCommentRequest {
  body: string;
  parent_id?: string;
}

export interface InquiryRequest {
  message: string;
  reference_tattoo_ids?: string[];
}
