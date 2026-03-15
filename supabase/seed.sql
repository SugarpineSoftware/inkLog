-- ============================================================
-- SEED DATA FOR DEVELOPMENT
-- NOTE: Auth users must be created via Supabase dashboard or CLI first.
-- These UUIDs must match auth.users entries.
-- ============================================================

-- Insert users
INSERT INTO public.users (id, username, display_name, bio, avatar_url, location, account_type, is_verified, follower_count, following_count, tattoo_count) VALUES
  ('11111111-1111-1111-1111-111111111111', 'inkmaster_rei', 'Rei Tanaka', 'Japanese tattoo artist. 15 years of experience. Tokyo-born, Brooklyn-based.', null, 'Brooklyn, NY', 'artist', true, 1200, 80, 45),
  ('22222222-2222-2222-2222-222222222222', 'blackwork_vera', 'Vera Morin', 'Blackwork & geometric specialist. Based in Portland, OR. DMs open for bookings.', null, 'Portland, OR', 'artist', true, 870, 60, 38),
  ('33333333-3333-3333-3333-333333333333', 'tattoo_collector_sam', 'Sam Chen', 'Collector of wearable art. 12 tattoos and counting.', null, 'Seattle, WA', 'collector', false, 120, 340, 12),
  ('44444444-4444-4444-4444-444444444444', 'inkjunkie_kai', 'Kai Okafor', 'Body art enthusiast. Traditional and Japanese styles.', null, 'Chicago, IL', 'collector', false, 89, 210, 8),
  ('55555555-5555-5555-5555-555555555555', 'bodyart_alex', 'Alex Rivera', 'Tattoo model and collector. Fine line and watercolor lover.', null, 'Los Angeles, CA', 'both', false, 2100, 450, 22);

-- Artist profiles
INSERT INTO public.artist_profiles (user_id, studio_name, studio_address, studio_city, studio_country, years_experience, booking_url, instagram_handle, hourly_rate, accepts_walk_ins, styles, specializations, is_taking_clients) VALUES
  ('11111111-1111-1111-1111-111111111111', 'Sakura Ink Studio', '456 Atlantic Ave', 'Brooklyn', 'US', 15, 'https://calendly.com/inkmaster-rei', 'inkmaster_rei', 20000, false, ARRAY['japanese', 'traditional', 'neo_traditional'], ARRAY['irezumi', 'dragons', 'koi fish', 'cherry blossoms'], true),
  ('22222222-2222-2222-2222-222222222222', 'Void Collective', '789 NW 23rd Ave', 'Portland', 'US', 9, 'https://bookme.com/blackwork-vera', 'blackwork_vera', 15000, true, ARRAY['blackwork', 'geometric', 'fine_line'], ARRAY['mandalas', 'sacred geometry', 'dotwork'], true);

-- Tattoos
INSERT INTO public.tattoos (id, user_id, artist_user_id, artist_name, studio_name, title, description, body_location, body_side, style, color_type, session_date, session_number, is_healed, is_finished, visibility, like_count, save_count, comment_count, cover_image_url) VALUES
  ('aaaa0001-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'Rei Tanaka', 'Sakura Ink Studio', 'Great Wave', 'Hokusai-inspired piece covering my entire forearm. 3 sessions, fully healed.', 'arm_lower', 'left', 'japanese', 'black_grey', '2024-03-15', 3, true, true, 'public', 342, 87, 14, 'https://via.placeholder.com/800x1000?text=Great+Wave+Tattoo'),
  ('aaaa0002-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222', 'Vera Morin', 'Void Collective', 'Sacred Geometry Chest', 'Geometric mandala centered on sternum. Single session, still healing.', 'chest', 'center', 'geometric', 'black_grey', '2025-01-20', 1, false, true, 'public', 218, 64, 7, 'https://via.placeholder.com/800x1000?text=Geometric+Chest'),
  ('aaaa0003-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '44444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111', 'Rei Tanaka', 'Sakura Ink Studio', 'Dragon Sleeve (WIP)', 'Full sleeve in progress — dragon ascending from wrist to shoulder. Currently 2 of 4 sessions done.', 'arm_upper', 'right', 'japanese', 'color', '2024-11-10', 2, false, false, 'public', 891, 203, 31, 'https://via.placeholder.com/800x1000?text=Dragon+Sleeve+WIP'),
  ('aaaa0004-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '44444444-4444-4444-4444-444444444444', null, 'Local Artist', null, 'Traditional Eagle', 'Bold traditional eagle on my calf from a local shop back home.', 'calf', 'right', 'traditional', 'color', '2023-06-01', 1, true, true, 'public', 156, 29, 5, 'https://via.placeholder.com/800x1000?text=Traditional+Eagle'),
  ('aaaa0005-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '55555555-5555-5555-5555-555555555555', '22222222-2222-2222-2222-222222222222', 'Vera Morin', 'Void Collective', 'Dotwork Ribcage', 'Intricate dotwork piece spanning my entire left ribcage. Vera is incredible.', 'ribs', 'left', 'blackwork', 'black_grey', '2024-08-22', 2, true, true, 'public', 674, 188, 22, 'https://via.placeholder.com/800x1000?text=Dotwork+Ribs'),
  ('aaaa0006-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '55555555-5555-5555-5555-555555555555', null, 'Mia Santos', 'Bloom Studio', 'Watercolor Peonies', 'Soft watercolor peonies wrapping around my ankle. So delicate.', 'ankle', 'left', 'watercolor', 'color', '2024-05-14', 1, true, true, 'public', 512, 142, 18, 'https://via.placeholder.com/800x1000?text=Watercolor+Peonies'),
  ('aaaa0007-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Rei Tanaka', 'Sakura Ink Studio', 'Test Piece - Koi', 'A koi fish I tattooed on myself for practice. On my upper thigh.', 'thigh', 'right', 'japanese', 'color', '2024-12-01', 1, false, true, 'public', 1203, 287, 44, 'https://via.placeholder.com/800x1000?text=Self+Tattoo+Koi'),
  ('aaaa0008-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222', null, null, null, 'Geometric Back Piece', 'Large geometric composition spanning upper and lower back. This is my magnum opus.', 'back_upper', 'center', 'geometric', 'black_grey', '2023-09-30', 4, true, true, 'public', 2100, 560, 89, 'https://via.placeholder.com/800x1000?text=Geometric+Back+Piece');

-- Tattoo tags
INSERT INTO public.tattoo_tags (tattoo_id, tag) VALUES
  ('aaaa0001-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'japanese'),
  ('aaaa0001-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'wave'),
  ('aaaa0001-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'hokusai'),
  ('aaaa0001-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'forearm'),
  ('aaaa0002-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'geometric'),
  ('aaaa0002-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'mandala'),
  ('aaaa0002-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'sternum'),
  ('aaaa0003-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dragon'),
  ('aaaa0003-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'sleeve'),
  ('aaaa0003-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'wip'),
  ('aaaa0004-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'traditional'),
  ('aaaa0004-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'eagle'),
  ('aaaa0005-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dotwork'),
  ('aaaa0005-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ribcage'),
  ('aaaa0006-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'watercolor'),
  ('aaaa0006-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'floral'),
  ('aaaa0006-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ankle'),
  ('aaaa0007-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'koi'),
  ('aaaa0007-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'japanese'),
  ('aaaa0008-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'geometric'),
  ('aaaa0008-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'backpiece'),
  ('aaaa0008-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'blackwork');

-- Follows (collectors follow artists, some cross-follows)
INSERT INTO public.follows (follower_id, following_id) VALUES
  ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111'),
  ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222'),
  ('33333333-3333-3333-3333-333333333333', '55555555-5555-5555-5555-555555555555'),
  ('44444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111'),
  ('44444444-4444-4444-4444-444444444444', '22222222-2222-2222-2222-222222222222'),
  ('44444444-4444-4444-4444-444444444444', '33333333-3333-3333-3333-333333333333'),
  ('55555555-5555-5555-5555-555555555555', '11111111-1111-1111-1111-111111111111'),
  ('55555555-5555-5555-5555-555555555555', '22222222-2222-2222-2222-222222222222'),
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222'),
  ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111');

-- Likes
INSERT INTO public.likes (user_id, tattoo_id) VALUES
  ('33333333-3333-3333-3333-333333333333', 'aaaa0005-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  ('33333333-3333-3333-3333-333333333333', 'aaaa0007-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  ('33333333-3333-3333-3333-333333333333', 'aaaa0008-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  ('44444444-4444-4444-4444-444444444444', 'aaaa0001-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  ('44444444-4444-4444-4444-444444444444', 'aaaa0005-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  ('55555555-5555-5555-5555-555555555555', 'aaaa0001-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  ('55555555-5555-5555-5555-555555555555', 'aaaa0003-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  ('55555555-5555-5555-5555-555555555555', 'aaaa0007-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  ('11111111-1111-1111-1111-111111111111', 'aaaa0008-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  ('22222222-2222-2222-2222-222222222222', 'aaaa0003-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
