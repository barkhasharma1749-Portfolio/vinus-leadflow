-- ===== TEAM =====
INSERT INTO public.profiles (full_name, email, mobile, team_role) VALUES
 ('Vinus Admin','admin@vinusconsulting.com','+91 98110 20001','admin'),
 ('Rahul Mehra','rahul.mehra@vinusconsulting.com','+91 98110 20002','manager'),
 ('Priya Sharma','priya.sharma@vinusconsulting.com','+91 98110 20003','sales_executive'),
 ('Amit Khanna','amit.khanna@vinusconsulting.com','+91 98110 20004','sales_executive'),
 ('Neha Gupta','neha.gupta@vinusconsulting.com','+91 98110 20005','sales_executive'),
 ('Karan Sethi','karan.sethi@vinusconsulting.com','+91 98110 20006','marketing_executive');

-- ===== PROJECTS =====
INSERT INTO public.projects (name, developer, location, sector, property_type, configuration, price_min, price_max, area, possession, rera_number, status, description, website_url) VALUES
 ('Vinus Greens','DLF','Gurugram, Haryana','Sector 63','residential','3 BHK, 4 BHK',21000000,38000000,'2100 - 3400 sq.ft','Dec 2027','RC/REP/HARERA/GGM/2024/101','under_construction','Low-density luxury towers on Golf Course Extension Road with club, pool and landscaped decks.','https://vinusconsulting.com/'),
 ('Emerald Heights','M3M','Gurugram, Haryana','Sector 94','residential','2 BHK, 3 BHK',14500000,24000000,'1450 - 2200 sq.ft','Jun 2026','RC/REP/HARERA/GGM/2023/088','under_construction','Modern high-rise residences near Dwarka Expressway with excellent connectivity.','https://vinusconsulting.com/'),
 ('Vinus Business Park','Signature Global','Noida, UP','Sector 62','commercial','Office suites, Retail',9000000,42000000,'500 - 3000 sq.ft','Ready','UPRERAPRJ-2022-4471','ready_to_move','Grade-A office and retail spaces with high rental yield in a proven commercial belt.','https://vinusconsulting.com/'),
 ('Aravali Farms','Vinus Developers','Sohna, Haryana','Sector 2','farmhouse','1 Acre, 2 Acre',32000000,75000000,'1 - 2 acres','Dec 2026','HARERA/SOHNA/2024/019','upcoming','Gated farmhouse plots in the Aravali foothills, 40 minutes from Golf Course Road.','https://vinusconsulting.com/'),
 ('Skyline Plots','BPTP','Faridabad, Haryana','Sector 89','plots','180 - 500 sq.yd',8500000,26000000,'180 - 500 sq.yd','Ready','HARERA/FBD/2021/034','ready_to_move','Fully developed residential plots with clear titles and immediate registry.','https://vinusconsulting.com/'),
 ('Capital Yield Suites','Godrej','New Delhi','Aerocity','investment','Studio, 1 BHK',11000000,19500000,'450 - 850 sq.ft','Mar 2027','DLRERA2024P0012','under_construction','Serviced investment suites with assured rental management near the airport.','https://vinusconsulting.com/');

-- ===== CAMPAIGNS =====
INSERT INTO public.campaigns (name, platform, project_id, budget, spend, start_date, end_date, is_active, notes)
SELECT v.name, v.platform::public.lead_source, p.id, v.budget, v.spend, v.sd::date, v.ed::date, v.active, v.notes
FROM (VALUES
 ('Meta - Vinus Greens Launch','meta_ads','Vinus Greens',450000,318000,'2026-06-01','2026-10-31',true,'Lead form campaign targeting NCR HNI audience.'),
 ('Google Search - Gurgaon 3BHK','google_ads','Emerald Heights',380000,241000,'2026-05-15','2026-12-31',true,'High-intent search keywords.'),
 ('WhatsApp Broadcast - Investors','whatsapp','Capital Yield Suites',90000,42000,'2026-07-01','2026-09-30',true,'Re-engagement of past enquiries.'),
 ('Portal Listing - 99acres','property_portal','Skyline Plots',150000,150000,'2026-04-01','2026-08-31',false,'Plot inventory listing package.')
) AS v(name, platform, project_name, budget, spend, sd, ed, active, notes)
LEFT JOIN public.projects p ON p.name = v.project_name;

-- ===== LEADS =====
INSERT INTO public.leads (full_name, mobile, whatsapp, email, city, project_id, property_type, configuration, budget_min, budget_max, source, campaign_id, status, owner_id, requirement_notes, last_contacted_at, next_follow_up_at, created_at)
SELECT v.full_name, v.mobile, v.mobile, v.email, v.city, p.id, v.ptype::public.property_type, v.config,
       v.bmin, v.bmax, v.source::public.lead_source, c.id, v.status::public.lead_status, o.id, v.notes,
       now() - (v.last_days || ' days')::interval,
       CASE WHEN v.next_days IS NULL THEN NULL ELSE date_trunc('day', now()) + (v.next_days || ' days')::interval + interval '11 hours' END,
       now() - (v.created_days || ' days')::interval
FROM (VALUES
 ('Rohit Malhotra','+91 98100 11201','rohit.malhotra@gmail.com','Gurugram','Vinus Greens','residential','3 BHK',21000000,26000000,'meta_ads','Meta - Vinus Greens Launch','new','priya.sharma@vinusconsulting.com','Wants high floor, park facing.',1,0,2),
 ('Sneha Kapoor','+91 98100 11202','sneha.kapoor@gmail.com','New Delhi','Emerald Heights','residential','3 BHK',18000000,23000000,'google_ads','Google Search - Gurgaon 3BHK','contacted','amit.khanna@vinusconsulting.com','Shifting from South Delhi, school proximity important.',2,0,5),
 ('Vikram Singh','+91 98100 11203','vikram.singh@outlook.com','Noida','Vinus Business Park','commercial','Office suite',12000000,18000000,'website',NULL,'qualified','neha.gupta@vinusconsulting.com','Looking for pre-leased office with 8% yield.',1,1,9),
 ('Anjali Verma','+91 98100 11204','anjali.verma@gmail.com','Gurugram','Vinus Greens','residential','4 BHK',32000000,38000000,'referral',NULL,'interested','priya.sharma@vinusconsulting.com','Referred by an existing Vinus Greens buyer.',3,2,14),
 ('Manish Agarwal','+91 98100 11205','manish.agarwal@gmail.com','Faridabad','Skyline Plots','plots','300 sq.yd',12000000,16000000,'property_portal','Portal Listing - 99acres','site_visit_planned','amit.khanna@vinusconsulting.com','Wants corner plot, immediate registry.',1,1,11),
 ('Deepak Chauhan','+91 98100 11206','deepak.chauhan@gmail.com','Gurugram','Aravali Farms','farmhouse','1 Acre',32000000,40000000,'meta_ads','Meta - Vinus Greens Launch','site_visit_done','neha.gupta@vinusconsulting.com','Visited Sohna site, liked the eastern plot cluster.',4,3,21),
 ('Ritu Bansal','+91 98100 11207','ritu.bansal@gmail.com','New Delhi','Capital Yield Suites','investment','Studio',11000000,13000000,'whatsapp','WhatsApp Broadcast - Investors','negotiation','priya.sharma@vinusconsulting.com','Negotiating on 4% discount and furnishing.',1,1,26),
 ('Sandeep Rana','+91 98100 11208','sandeep.rana@gmail.com','Gurugram','Emerald Heights','residential','2 BHK',14500000,17000000,'calling',NULL,'booking','amit.khanna@vinusconsulting.com','Token received, agreement pending.',2,4,32),
 ('Pooja Nair','+91 98100 11209','pooja.nair@gmail.com','Noida','Vinus Business Park','commercial','Retail',9000000,12000000,'walk_in',NULL,'closed_won','neha.gupta@vinusconsulting.com','Booked retail unit G-14.',7,NULL,45),
 ('Arjun Rathore','+91 98100 11210','arjun.rathore@gmail.com','Gurugram','Vinus Greens','residential','3 BHK',20000000,24000000,'google_ads','Google Search - Gurgaon 3BHK','lost','priya.sharma@vinusconsulting.com','Bought with a competitor in Sector 65.',12,NULL,52),
 ('Kavita Joshi','+91 98100 11211','kavita.joshi@gmail.com','New Delhi','Emerald Heights','residential','3 BHK',17000000,21000000,'organic',NULL,'not_interested','amit.khanna@vinusconsulting.com','Dropped purchase plan this year.',9,NULL,38),
 ('Unknown Caller','+91 98100 11212',NULL,'Gurugram',NULL,NULL,NULL,NULL,NULL,'meta_ads','Meta - Vinus Greens Launch','wrong_number','neha.gupta@vinusconsulting.com','Number not in service.',6,NULL,18),
 ('Rohit Malhotra','+91 98100 11201','rohit.m@gmail.com','Gurugram','Vinus Greens','residential','3 BHK',21000000,26000000,'website',NULL,'duplicate','priya.sharma@vinusconsulting.com','Duplicate of VC-01001.',4,NULL,3),
 ('Suresh Iyer','+91 98100 11213','suresh.iyer@gmail.com','Noida','Capital Yield Suites','investment','1 BHK',15000000,19500000,'referral',NULL,'future_requirement','amit.khanna@vinusconsulting.com','Will invest after March 2027.',15,60,40),
 ('Meera Dutta','+91 98100 11214','meera.dutta@gmail.com','Gurugram','Vinus Greens','residential','4 BHK',33000000,38000000,'meta_ads','Meta - Vinus Greens Launch','new','neha.gupta@vinusconsulting.com','Enquired via Instagram ad.',0,0,1),
 ('Nikhil Sood','+91 98100 11215','nikhil.sood@gmail.com','Gurugram','Emerald Heights','residential','2 BHK',14500000,16500000,'meta_ads','Meta - Vinus Greens Launch','new','priya.sharma@vinusconsulting.com','First-time buyer, home loan needed.',0,1,1),
 ('Tanya Bhatt','+91 98100 11216','tanya.bhatt@gmail.com','New Delhi','Capital Yield Suites','investment','Studio',11000000,12500000,'website',NULL,'contacted','amit.khanna@vinusconsulting.com','Wants assured rental details.',1,0,4),
 ('Harish Yadav','+91 98100 11217','harish.yadav@gmail.com','Faridabad','Skyline Plots','plots','180 sq.yd',8500000,10500000,'property_portal','Portal Listing - 99acres','contacted','neha.gupta@vinusconsulting.com','Budget constrained, checking loan eligibility.',2,1,6),
 ('Shalini Rao','+91 98100 11218','shalini.rao@gmail.com','Gurugram','Vinus Greens','residential','3 BHK',22000000,27000000,'organic',NULL,'qualified','priya.sharma@vinusconsulting.com','Ready with 20% down payment.',1,2,8),
 ('Gaurav Puri','+91 98100 11219','gaurav.puri@gmail.com','Noida','Vinus Business Park','commercial','Office suite',18000000,25000000,'google_ads','Google Search - Gurgaon 3BHK','qualified','amit.khanna@vinusconsulting.com','Setting up a new IT office.',2,3,10),
 ('Isha Chopra','+91 98100 11220','isha.chopra@gmail.com','Gurugram','Emerald Heights','residential','3 BHK',19000000,23000000,'referral',NULL,'interested','neha.gupta@vinusconsulting.com','Shortlisted two options.',3,2,13),
 ('Rakesh Tiwari','+91 98100 11221','rakesh.tiwari@gmail.com','Delhi NCR','Aravali Farms','farmhouse','2 Acre',60000000,75000000,'walk_in',NULL,'interested','priya.sharma@vinusconsulting.com','Weekend home for family.',4,5,16),
 ('Bhavna Saxena','+91 98100 11222','bhavna.saxena@gmail.com','Gurugram','Vinus Greens','residential','3 BHK',21000000,25000000,'whatsapp','WhatsApp Broadcast - Investors','site_visit_planned','amit.khanna@vinusconsulting.com','Site visit scheduled with spouse.',1,2,12),
 ('Yash Arora','+91 98100 11223','yash.arora@gmail.com','Noida','Vinus Business Park','commercial','Retail',9500000,11000000,'calling',NULL,'site_visit_planned','neha.gupta@vinusconsulting.com','Pickup required from Sector 18.',1,3,15),
 ('Divya Menon','+91 98100 11224','divya.menon@gmail.com','Gurugram','Emerald Heights','residential','2 BHK',15000000,18000000,'meta_ads','Meta - Vinus Greens Launch','site_visit_done','priya.sharma@vinusconsulting.com','Liked tower C, checking payment plan.',5,2,24),
 ('Ashok Pillai','+91 98100 11225','ashok.pillai@gmail.com','New Delhi','Capital Yield Suites','investment','1 BHK',16000000,19500000,'website',NULL,'site_visit_done','amit.khanna@vinusconsulting.com','Comparing yields with Aerocity resale.',6,3,27),
 ('Simran Kaur','+91 98100 11226','simran.kaur@gmail.com','Gurugram','Vinus Greens','residential','4 BHK',34000000,38000000,'referral',NULL,'negotiation','neha.gupta@vinusconsulting.com','Asking for two free parking slots.',2,1,30),
 ('Mohit Grover','+91 98100 11227','mohit.grover@gmail.com','Faridabad','Skyline Plots','plots','500 sq.yd',22000000,26000000,'property_portal','Portal Listing - 99acres','negotiation','priya.sharma@vinusconsulting.com','Price close, registry timeline discussion.',3,2,34),
 ('Preeti Sinha','+91 98100 11228','preeti.sinha@gmail.com','Gurugram','Emerald Heights','residential','3 BHK',19500000,22000000,'google_ads','Google Search - Gurgaon 3BHK','booking','amit.khanna@vinusconsulting.com','Booking amount cleared.',1,6,36),
 ('Rajeev Bhardwaj','+91 98100 11229','rajeev.bhardwaj@gmail.com','Gurugram','Aravali Farms','farmhouse','1 Acre',33000000,36000000,'walk_in',NULL,'closed_won','neha.gupta@vinusconsulting.com','Registry completed for plot A-22.',20,NULL,70),
 ('Alok Nanda','+91 98100 11230','alok.nanda@gmail.com','Noida','Vinus Business Park','commercial','Office suite',20000000,28000000,'organic',NULL,'closed_won','priya.sharma@vinusconsulting.com','Purchased 1800 sq.ft office.',25,NULL,80),
 ('Farhan Qureshi','+91 98100 11231','farhan.qureshi@gmail.com','New Delhi','Capital Yield Suites','investment','Studio',11000000,12000000,'whatsapp','WhatsApp Broadcast - Investors','lost','amit.khanna@vinusconsulting.com','Went with another investment product.',18,NULL,60),
 ('Nidhi Aggarwal','+91 98100 11232','nidhi.aggarwal@gmail.com','Gurugram','Emerald Heights','residential','2 BHK',14500000,16000000,'calling',NULL,'lost','neha.gupta@vinusconsulting.com','Budget mismatch.',14,NULL,48),
 ('Sanjay Kohli','+91 98100 11233','sanjay.kohli@gmail.com','Gurugram','Vinus Greens','residential','3 BHK',21000000,24000000,'meta_ads','Meta - Vinus Greens Launch','contacted','priya.sharma@vinusconsulting.com','Asked for brochure on WhatsApp.',1,0,3),
 ('Ananya Roy','+91 98100 11234','ananya.roy@gmail.com','Noida','Vinus Business Park','commercial','Retail',9000000,10500000,'website',NULL,'new','amit.khanna@vinusconsulting.com','Website contact form enquiry.',0,1,1),
 ('Vivek Saluja','+91 98100 11235','vivek.saluja@gmail.com','Faridabad','Skyline Plots','plots','250 sq.yd',10000000,13000000,'organic',NULL,'qualified','neha.gupta@vinusconsulting.com','Verified funds, wants east facing.',2,0,7),
 ('Ruchi Dhawan','+91 98100 11236','ruchi.dhawan@gmail.com','Gurugram','Vinus Greens','residential','4 BHK',32000000,35000000,'referral',NULL,'interested','priya.sharma@vinusconsulting.com','Compared with Sector 63A options.',3,4,19),
 ('Tarun Bajaj','+91 98100 11237','tarun.bajaj@gmail.com','New Delhi','Aravali Farms','farmhouse','1 Acre',32000000,38000000,'meta_ads','Meta - Vinus Greens Launch','future_requirement','amit.khanna@vinusconsulting.com','Looking again after Diwali.',11,45,44)
) AS v(full_name, mobile, email, city, project_name, ptype, config, bmin, bmax, source, campaign_name, status, owner_email, notes, last_days, next_days, created_days)
LEFT JOIN public.projects p ON p.name = v.project_name
LEFT JOIN public.campaigns c ON c.name = v.campaign_name
LEFT JOIN public.profiles o ON o.email = v.owner_email;

-- ===== FOLLOW UPS =====
INSERT INTO public.follow_ups (lead_id, due_at, type, status, notes, assigned_to, completed_at)
SELECT l.id, l.next_follow_up_at,
  (ARRAY['call','whatsapp','email','meeting','call','call'])[1 + (abs(hashtext(l.lead_code)) % 6)]::public.followup_type,
  'pending', 'Scheduled follow-up with ' || l.full_name || '.', l.owner_id, NULL
FROM public.leads l
WHERE l.next_follow_up_at IS NOT NULL;

INSERT INTO public.follow_ups (lead_id, due_at, type, status, notes, outcome, assigned_to, completed_at)
SELECT l.id, l.last_contacted_at, 'call', 'completed',
  'Introductory call with ' || l.full_name || '.', 'Requirement captured, shared project details.',
  l.owner_id, l.last_contacted_at
FROM public.leads l
WHERE l.last_contacted_at IS NOT NULL;

INSERT INTO public.follow_ups (lead_id, due_at, type, status, notes, assigned_to)
SELECT l.id, date_trunc('day', now()) - interval '2 days' + interval '16 hours', 'whatsapp', 'missed',
  'Shared brochure on WhatsApp, no response.', l.owner_id
FROM public.leads l
WHERE l.status IN ('lost','not_interested');

-- ===== SITE VISITS =====
INSERT INTO public.site_visits (lead_id, project_id, visit_at, salesperson_id, pickup_required, status, feedback, next_action)
SELECT l.id, l.project_id,
  date_trunc('day', now()) + ((1 + (abs(hashtext(l.lead_code)) % 6)) || ' days')::interval + interval '11 hours',
  l.owner_id, (abs(hashtext(l.lead_code)) % 2 = 0), 'planned', NULL, 'Confirm a day before the visit.'
FROM public.leads l
WHERE l.status IN ('site_visit_planned','interested');

INSERT INTO public.site_visits (lead_id, project_id, visit_at, salesperson_id, pickup_required, status, feedback, next_action)
SELECT l.id, l.project_id,
  now() - ((3 + (abs(hashtext(l.lead_code)) % 10)) || ' days')::interval,
  l.owner_id, false, 'completed',
  'Client visited the site and reviewed the sample unit.', 'Share revised payment plan.'
FROM public.leads l
WHERE l.status IN ('site_visit_done','negotiation','booking','closed_won');

-- ===== CUSTOMERS =====
INSERT INTO public.customers (lead_id, full_name, mobile, email, city, project_id, unit_number, booking_amount, deal_value, booking_date, owner_id, notes)
SELECT l.id, l.full_name, l.mobile, l.email, l.city, l.project_id,
  'U-' || lpad((100 + (abs(hashtext(l.lead_code)) % 800))::text, 3, '0'),
  round(COALESCE(l.budget_max, 15000000) * 0.1), COALESCE(l.budget_max, 15000000),
  (now() - interval '20 days')::date, l.owner_id, 'Converted from lead ' || l.lead_code || '.'
FROM public.leads l
WHERE l.status IN ('booking','closed_won');

-- ===== ACTIVITIES =====
INSERT INTO public.lead_activities (lead_id, type, title, body, actor_id, created_at)
SELECT l.id, 'created', 'Lead created', 'Lead captured from ' || replace(l.source::text,'_',' ') || '.', l.owner_id, l.created_at
FROM public.leads l;

INSERT INTO public.lead_activities (lead_id, type, title, body, actor_id, created_at)
SELECT l.id, 'status_change', 'Status set to ' || replace(l.status::text,'_',' '), 'Pipeline stage updated.', l.owner_id, COALESCE(l.last_contacted_at, l.created_at)
FROM public.leads l WHERE l.status <> 'new';

INSERT INTO public.lead_activities (lead_id, type, title, body, actor_id, created_at)
SELECT l.id, 'call_note', 'Call note', COALESCE(l.requirement_notes,'Discussed requirement and budget.'), l.owner_id, COALESCE(l.last_contacted_at, l.created_at)
FROM public.leads l WHERE l.last_contacted_at IS NOT NULL;