-- Test if the teacher_verifications table is locked or functional
INSERT INTO teacher_verifications (user_id, experience_years, expertise_areas, certification_urls)
SELECT id, 5, ARRAY['Test'], ARRAY['http://example.com'] 
FROM users 
LIMIT 1;

-- Check if it inserted
SELECT * FROM teacher_verifications;
