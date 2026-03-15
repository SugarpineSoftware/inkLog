export type BodyLocation =
  | 'neck' | 'chest' | 'arm_upper' | 'arm_lower' | 'wrist'
  | 'hand' | 'back_upper' | 'back_lower' | 'ribs' | 'stomach'
  | 'hip' | 'thigh' | 'knee' | 'calf' | 'ankle' | 'foot'
  | 'head' | 'face' | 'other';

export type BodySide = 'left' | 'right' | 'center' | 'full';

export type TattooStyle =
  | 'traditional' | 'neo_traditional' | 'japanese' | 'blackwork'
  | 'realism' | 'watercolor' | 'geometric' | 'tribal'
  | 'new_school' | 'illustrative' | 'fine_line' | 'other';

export type ColorType = 'black_grey' | 'color' | 'mixed';

export type Visibility = 'public' | 'followers' | 'private';

export interface TattooImage {
  id: string;
  tattoo_id: string;
  storage_path: string;
  url: string;
  thumbnail_url: string;
  width: number | null;
  height: number | null;
  is_cover: boolean;
  sort_order: number;
  taken_at: string | null;
  is_healed_photo: boolean;
  created_at: string;
}

export interface Tattoo {
  id: string;
  user_id: string;
  artist_user_id: string | null;
  artist_name: string | null;
  studio_name: string | null;
  title: string | null;
  description: string | null;
  body_location: BodyLocation;
  body_side: BodySide | null;
  style: TattooStyle;
  color_type: ColorType;
  session_date: string | null;
  session_number: number;
  is_healed: boolean;
  is_finished: boolean;
  visibility: Visibility;
  like_count: number;
  save_count: number;
  comment_count: number;
  cover_image_url: string;
  tags: string[];
  images: TattooImage[];
  created_at: string;
  updated_at: string;
}

export interface TattooWithUser extends Tattoo {
  user: {
    id: string;
    username: string;
    display_name: string | null;
    avatar_url: string | null;
    is_verified: boolean;
    account_type: string;
  };
  is_liked?: boolean;
  is_saved?: boolean;
}

export interface Comment {
  id: string;
  tattoo_id: string;
  user_id: string;
  parent_id: string | null;
  body: string;
  like_count: number;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  user: {
    id: string;
    username: string;
    display_name: string | null;
    avatar_url: string | null;
  };
  is_liked?: boolean;
  replies?: Comment[];
}

export const BODY_LOCATION_LABELS: Record<BodyLocation, string> = {
  neck: 'Neck',
  chest: 'Chest',
  arm_upper: 'Upper Arm',
  arm_lower: 'Lower Arm',
  wrist: 'Wrist',
  hand: 'Hand',
  back_upper: 'Upper Back',
  back_lower: 'Lower Back',
  ribs: 'Ribs',
  stomach: 'Stomach',
  hip: 'Hip',
  thigh: 'Thigh',
  knee: 'Knee',
  calf: 'Calf',
  ankle: 'Ankle',
  foot: 'Foot',
  head: 'Head',
  face: 'Face',
  other: 'Other',
};

export const TATTOO_STYLE_LABELS: Record<TattooStyle, string> = {
  traditional: 'Traditional',
  neo_traditional: 'Neo Traditional',
  japanese: 'Japanese',
  blackwork: 'Blackwork',
  realism: 'Realism',
  watercolor: 'Watercolor',
  geometric: 'Geometric',
  tribal: 'Tribal',
  new_school: 'New School',
  illustrative: 'Illustrative',
  fine_line: 'Fine Line',
  other: 'Other',
};
