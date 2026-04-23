-- Test with all required fields to see if the database accepts it instantly
INSERT INTO teacher_verifications (user_id, degree_url, experience_years, expertise_areas, certification_urls, status)
SELECT id, 'https://example.com/degree', 5, ARRAY['Test'], ARRAY['https://example.com/cert'], 'pending'
FROM users 
LIMIT 1;

-- Check if it inserted
SELECT * FROM teacher_verifications;
