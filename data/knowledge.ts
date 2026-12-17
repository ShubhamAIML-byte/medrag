// Sample medical knowledge base for MedRAG (educational use only).
// Each entry is one retrievable "document". Add more entries, or let users
// upload their own .txt/.md notes in the UI, to grow the corpus.

export type KBDoc = {
  id: string;
  title: string;
  source: string;
  text: string;
};

export const KNOWLEDGE_BASE: KBDoc[] = [
  {
    id: "diabetes-t2",
    title: "Type 2 diabetes mellitus",
    source: "ADA Standards of Care; WHO diabetes fact sheet",
    text: `Type 2 diabetes is a chronic condition in which the body does not use insulin properly (insulin resistance) and insulin secretion becomes relatively insufficient, causing high blood glucose. Common symptoms: frequent urination (polyuria), excessive thirst (polydipsia), unexplained weight loss, fatigue, blurred vision, slow-healing wounds; many people have no symptoms early on. Diagnostic criteria (any one, confirmed on repeat testing unless clearly symptomatic): fasting plasma glucose of 126 mg/dL (7.0 mmol/L) or higher; HbA1c of 6.5% or higher; 2-hour plasma glucose of 200 mg/dL (11.1 mmol/L) or higher during a 75 g oral glucose tolerance test; or a random glucose of 200 mg/dL or higher with classic symptoms. Prediabetes: fasting glucose 100-125 mg/dL or HbA1c 5.7-6.4%. Management: weight reduction, regular physical activity (about 150 minutes per week of moderate activity), healthy diet, and medicines chosen by a doctor; metformin is commonly used first-line. Long-term complications include damage to eyes (retinopathy), kidneys (nephropathy), nerves (neuropathy), heart disease and stroke, so regular screening is recommended.`,
  },
  {
    id: "hypertension",
    title: "Hypertension (high blood pressure)",
    source: "ACC/AHA 2017 blood pressure guideline; WHO hypertension fact sheet",
    text: `Hypertension is persistently raised blood pressure in the arteries and is a major risk factor for heart attack, stroke and kidney disease. It is often called a "silent killer" because most people have no symptoms. ACC/AHA categories for adults: normal below 120/80 mmHg; elevated 120-129 systolic with diastolic below 80; stage 1 hypertension 130-139 systolic or 80-89 diastolic; stage 2 hypertension 140 or higher systolic or 90 or higher diastolic. Note that WHO and many other guidelines define hypertension as 140/90 mmHg or higher. A reading above 180 systolic and/or above 120 diastolic is a hypertensive crisis; with symptoms such as chest pain, breathlessness, weakness, confusion or vision change it is an emergency. Diagnosis should be based on repeated readings, ideally including home or ambulatory measurements. Lifestyle measures: reduce salt intake, DASH-style diet rich in fruits and vegetables, regular exercise, weight control, limiting alcohol and stopping tobacco. Medicines (for example ACE inhibitors, ARBs, calcium channel blockers, thiazide diuretics) are prescribed by a doctor.`,
  },
  {
    id: "dengue",
    title: "Dengue fever",
    source: "WHO dengue fact sheet and clinical guidelines",
    text: `Dengue is a viral infection spread by Aedes mosquitoes, which bite mainly during the day. Symptoms usually start 4-10 days after the bite: high fever, severe headache, pain behind the eyes, muscle and joint pain, nausea, vomiting, swollen glands and rash. Warning signs of severe dengue usually appear around the time the fever goes down (24-48 hours after defervescence): severe abdominal pain, persistent vomiting, bleeding from gums or nose, blood in vomit or stool, rapid breathing, fatigue or restlessness, and enlarged liver; laboratory signs include rising haematocrit with a rapid fall in platelet count. Anyone with warning signs needs urgent hospital care. There is no specific antiviral treatment; care is supportive with rest, oral fluids and paracetamol for fever and pain. Aspirin and NSAIDs such as ibuprofen should be avoided because they increase bleeding risk. Diagnosis uses NS1 antigen testing early in illness, and IgM/IgG antibody tests later. Prevention: eliminate standing water, use repellents, wear long sleeves and use window screens or bed nets.`,
  },
  {
    id: "malaria",
    title: "Malaria",
    source: "WHO malaria fact sheet",
    text: `Malaria is a life-threatening disease caused by Plasmodium parasites transmitted through the bites of infected female Anopheles mosquitoes. The main species are P. falciparum (most dangerous) and P. vivax (can relapse from dormant liver stages). Symptoms typically begin 10-15 days after the bite: fever, chills, headache, sweating, body aches, nausea and vomiting; fever may come in cycles. Severe malaria, mostly from P. falciparum, can cause confusion or coma, convulsions, severe anaemia, breathing difficulty, kidney failure and low blood sugar, and needs emergency treatment. Diagnosis is by blood smear microscopy or a rapid diagnostic test (RDT) and should be done promptly for any fever in an endemic area or after travel there. Treatment depends on species and severity; artemisinin-based combination therapies (ACTs) are standard for uncomplicated falciparum malaria, and primaquine or tafenoquine may be used to prevent vivax relapse. Prevention: insecticide-treated bed nets, indoor residual spraying, repellents and chemoprophylaxis for travellers.`,
  },
  {
    id: "tuberculosis",
    title: "Tuberculosis (TB)",
    source: "WHO TB fact sheet; India National TB Elimination Programme (NTEP)",
    text: `Tuberculosis is a bacterial infection caused by Mycobacterium tuberculosis, spread through the air when a person with active lung TB coughs or sneezes. It most often affects the lungs but can affect any organ. Symptoms of pulmonary TB: cough lasting more than 2 weeks, sometimes with blood, fever (often in the evening), night sweats, weight loss, loss of appetite and chest pain. Diagnosis: sputum testing by rapid molecular tests (such as CBNAAT/GeneXpert or Truenat), which also detect rifampicin resistance, plus sputum microscopy and chest X-ray. Drug-sensitive TB is treated with a combination of antibiotics (isoniazid, rifampicin, pyrazinamide, ethambutol) for at least 6 months; completing the full course is essential to cure the disease and prevent drug resistance. Drug-resistant TB needs longer or different regimens. In India, TB diagnosis and treatment are free under NTEP, and patients receive nutritional support. People living with HIV, diabetes or malnutrition have higher risk.`,
  },
  {
    id: "typhoid",
    title: "Typhoid fever",
    source: "WHO typhoid fact sheet",
    text: `Typhoid fever is a systemic infection caused by Salmonella enterica serovar Typhi, spread through food or water contaminated with faeces. Symptoms develop gradually over 6-30 days: prolonged high fever, fatigue, headache, abdominal pain, nausea, loss of appetite, and constipation or diarrhoea; some people develop a rash. Complications such as intestinal bleeding or perforation can occur, usually in the second or third week. Diagnosis is best made with blood culture; the Widal test is unreliable and often misinterpreted. Treatment is with antibiotics prescribed by a doctor, chosen according to local resistance patterns because drug-resistant strains are increasing. Prevention: safe drinking water, proper sanitation, hand washing, food hygiene, and typhoid conjugate vaccines.`,
  },
  {
    id: "anaemia",
    title: "Iron-deficiency anaemia",
    source: "WHO haemoglobin thresholds for anaemia",
    text: `Anaemia is a condition in which haemoglobin concentration is lower than normal, reducing the blood's capacity to carry oxygen. Iron deficiency is the most common cause worldwide; others include vitamin B12 or folate deficiency, blood loss, infections such as malaria and hookworm, and inherited conditions such as thalassaemia. WHO haemoglobin thresholds for anaemia at sea level: below 13 g/dL in men, below 12 g/dL in non-pregnant women, and below 11 g/dL in pregnant women. Symptoms: tiredness, weakness, pale skin, shortness of breath on exertion, dizziness, headaches, cold hands and feet, and brittle nails. Diagnosis includes complete blood count and iron studies such as serum ferritin. Treatment addresses the cause and may include iron supplements and iron-rich foods (green leafy vegetables, legumes, meat, fish); vitamin C improves iron absorption while tea taken with meals reduces it. Unexplained iron deficiency in adults should be investigated for blood loss.`,
  },
  {
    id: "hypothyroidism",
    title: "Hypothyroidism",
    source: "American Thyroid Association patient guidance",
    text: `Hypothyroidism is a condition in which the thyroid gland does not produce enough thyroid hormone. The commonest cause in iodine-sufficient regions is autoimmune Hashimoto's thyroiditis; iodine deficiency is a cause in some areas. Symptoms develop slowly: fatigue, weight gain, feeling cold, constipation, dry skin, hair thinning, slowed heart rate, depression, memory problems, and heavy or irregular menstrual periods. Diagnosis: a raised TSH (thyroid-stimulating hormone) with low free T4 indicates overt hypothyroidism; raised TSH with normal free T4 is subclinical hypothyroidism. Treatment is daily levothyroxine, taken on an empty stomach, with the dose adjusted by a doctor based on repeat TSH testing every 6-8 weeks until stable. Untreated hypothyroidism in pregnancy can affect the baby's development, so pregnant women need close monitoring.`,
  },
  {
    id: "asthma",
    title: "Asthma",
    source: "Global Initiative for Asthma (GINA); WHO asthma fact sheet",
    text: `Asthma is a chronic inflammatory disease of the airways causing variable episodes of wheezing, shortness of breath, chest tightness and cough, often worse at night or early morning. Triggers include viral infections, allergens (dust mites, pollen, pets), smoke, air pollution, cold air and exercise. Diagnosis is based on typical symptoms plus evidence of variable airflow limitation on spirometry or peak flow testing. Treatment uses inhaled medicines: controller medicines containing inhaled corticosteroids reduce airway inflammation and the risk of attacks, and reliever medicines open the airways quickly. Current GINA guidance advises against treating adults and adolescents with a short-acting reliever alone, without an inhaled corticosteroid. Correct inhaler technique and a written asthma action plan are important. Emergency signs of a severe attack: difficulty speaking in full sentences, blue lips, drowsiness or confusion, or a reliever that is not helping; these require emergency care immediately.`,
  },
  {
    id: "heart-attack",
    title: "Heart attack warning signs",
    source: "American Heart Association; WHO cardiovascular disease fact sheet",
    text: `A heart attack (myocardial infarction) happens when blood flow to part of the heart muscle is blocked, usually by a clot in a coronary artery. Warning signs: chest pain, pressure, squeezing or discomfort lasting more than a few minutes or that goes away and comes back; pain spreading to one or both arms, the back, neck, jaw or stomach; shortness of breath; cold sweat, nausea or light-headedness. Women, older adults and people with diabetes may have less typical symptoms such as unusual fatigue, breathlessness or nausea. A suspected heart attack is an emergency: call emergency services immediately (112 or 108 in India) rather than driving yourself. Emergency dispatchers or doctors may advise chewing aspirin if the person is not allergic and has no reason not to take it. Rapid treatment to reopen the artery (angioplasty or clot-dissolving drugs) saves heart muscle; time is critical. Risk factors include high blood pressure, high cholesterol, diabetes, smoking, obesity, physical inactivity and family history.`,
  },
  {
    id: "stroke",
    title: "Stroke recognition (BE-FAST)",
    source: "American Stroke Association; WHO",
    text: `A stroke occurs when blood supply to part of the brain is interrupted (ischaemic stroke) or a blood vessel in the brain bursts (haemorrhagic stroke). Use BE-FAST to recognise it: Balance - sudden loss of balance or coordination; Eyes - sudden vision loss or double vision; Face - one side of the face droops; Arms - weakness or numbness in one arm or leg; Speech - slurred or strange speech or difficulty understanding; Time - call emergency services immediately and note the time symptoms started. Other signs include sudden severe headache and confusion. Clot-dissolving treatment (thrombolysis) and clot removal (thrombectomy) are time-sensitive, so every minute matters. Do not give food, drink or medicines by mouth to someone with suspected stroke. Main risk factors: high blood pressure, atrial fibrillation, diabetes, smoking, high cholesterol and previous stroke or TIA (mini-stroke).`,
  },
  {
    id: "dehydration-ors",
    title: "Diarrhoea, dehydration and ORS",
    source: "WHO/UNICEF guidance on diarrhoeal disease",
    text: `Diarrhoea is the passage of three or more loose or liquid stools per day. The main danger is dehydration, which is especially serious in young children and older adults. Signs of dehydration: thirst, dry mouth, reduced urine, sunken eyes, lethargy, and in infants a sunken fontanelle and no tears when crying. Treatment cornerstone is oral rehydration solution (ORS); WHO recommends low-osmolarity ORS, sipped frequently, plus continued feeding and breastfeeding. Children with diarrhoea should also receive zinc supplements for 10-14 days, which reduces the duration and severity of the episode. Seek urgent medical care for blood in stool, inability to drink, repeated vomiting, high fever, signs of severe dehydration (very sleepy, not passing urine, very sunken eyes), or diarrhoea lasting more than 14 days. Antibiotics are not needed for most watery diarrhoea. Prevention: safe water, sanitation, hand washing with soap, breastfeeding and rotavirus vaccination.`,
  },
  {
    id: "fever-adults",
    title: "Fever in adults: when to seek care",
    source: "General clinical guidance (NHS / MedlinePlus)",
    text: `Fever is a body temperature of about 38 degrees C (100.4 degrees F) or higher and is usually a sign that the body is fighting an infection. Most fevers from common viral infections settle within a few days with rest and fluids. Paracetamol (acetaminophen) can relieve discomfort when used at the dose on the label; do not exceed the maximum daily dose. Seek medical care if fever lasts more than 3 days, is 39.4 degrees C (103 degrees F) or higher, or comes with any red-flag sign: stiff neck, severe headache, confusion, a rash that does not fade when pressed, difficulty breathing, chest pain, persistent vomiting, painful urination, or seizures. People with weakened immunity, pregnant women, the elderly and those who have recently travelled to malaria or dengue areas should seek care earlier. In tropical regions, fever with these risks should be tested for malaria, dengue and typhoid.`,
  },
  {
    id: "migraine",
    title: "Migraine and headache red flags",
    source: "WHO headache disorders fact sheet; NICE headache guidance",
    text: `Migraine is a common primary headache disorder with recurrent attacks of moderate to severe, often one-sided, throbbing headache lasting 4-72 hours, often with nausea and sensitivity to light and sound. Some people have an aura beforehand, such as visual zigzag lines or tingling. Triggers can include stress, lack of sleep, skipped meals, hormonal changes and certain foods. Acute treatment includes simple painkillers (paracetamol, NSAIDs) and triptans prescribed by a doctor; frequent painkiller use (more than about 10-15 days a month) can cause medication-overuse headache. Preventive medicines are considered for frequent attacks. Red flags requiring urgent assessment: sudden "thunderclap" headache reaching maximum intensity within a minute, the worst headache of one's life, headache with fever and stiff neck, new neurological symptoms (weakness, speech or vision loss), headache after head injury, or a new headache pattern after age 50.`,
  },
  {
    id: "antibiotics",
    title: "Antibiotic use and resistance",
    source: "WHO antimicrobial resistance fact sheet",
    text: `Antibiotics treat bacterial infections; they do not work against viral infections such as the common cold, influenza or most sore throats and coughs. Unnecessary use increases side effects and drives antimicrobial resistance (AMR), in which bacteria evolve so that medicines no longer work, making infections harder to treat and increasing the risk of death. Good practice: take antibiotics only when prescribed by a qualified health worker, take them exactly as directed, do not share them or use leftover antibiotics, and do not pressure doctors to prescribe them for viral illness. Prevent infections through hand washing, safe food preparation, vaccination and safe sex. AMR is listed by WHO as one of the top global public health threats.`,
  },
];
