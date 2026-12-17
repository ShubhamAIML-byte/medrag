// Labelled evaluation set for MedRAG retrieval.
// Two questions per knowledge-base topic (25 topics -> 50 questions):
//   type "keyword"    - uses the same medical terms as the source text
//   type "paraphrase" - lay wording that avoids the source's key terms,
//                       to test whether retrieval works by meaning
// `relevant` is the id of the topic whose passages answer the question
// (relevance is judged at topic level; any chunk of that topic counts).

export type TestQuestion = {
  id: string;
  question: string;
  relevant: string;
  type: "keyword" | "paraphrase";
};

export const TEST_SET: TestQuestion[] = [
  { id: "q01", relevant: "diabetes-t2", type: "keyword", question: "What HbA1c and fasting plasma glucose values diagnose type 2 diabetes?" },
  { id: "q02", relevant: "diabetes-t2", type: "paraphrase", question: "I'm always thirsty, peeing a lot and losing weight without trying. What long-term sugar condition could cause this?" },
  { id: "q03", relevant: "hypertension", type: "keyword", question: "What are the ACC/AHA stage 1 and stage 2 hypertension thresholds?" },
  { id: "q04", relevant: "hypertension", type: "paraphrase", question: "My reading at the pharmacy machine was 150 over 95. Is that a problem for my heart and arteries?" },
  { id: "q05", relevant: "dengue", type: "keyword", question: "What are the warning signs of severe dengue and why avoid NSAIDs?" },
  { id: "q06", relevant: "dengue", type: "paraphrase", question: "After a mosquito bite I had high fever and pain behind my eyes, and now my platelet count is dropping. What illness is this?" },
  { id: "q07", relevant: "malaria", type: "keyword", question: "How is Plasmodium falciparum malaria diagnosed and treated with ACTs?" },
  { id: "q08", relevant: "malaria", type: "paraphrase", question: "Fever that comes and goes with shivering chills after a trip to a forest area with night-biting mosquitoes. What parasite infection should be tested for?" },
  { id: "q09", relevant: "tuberculosis", type: "keyword", question: "What is the treatment duration for drug-sensitive tuberculosis under NTEP?" },
  { id: "q10", relevant: "tuberculosis", type: "paraphrase", question: "Coughing for over three weeks, sweating at night and losing weight. Which lung infection spread through the air could this be?" },
  { id: "q11", relevant: "typhoid", type: "keyword", question: "Why is the Widal test unreliable for typhoid fever diagnosis?" },
  { id: "q12", relevant: "typhoid", type: "paraphrase", question: "A fever that keeps climbing for a week with stomach ache after eating street food and drinking unsafe water. What bacterial infection is likely?" },
  { id: "q13", relevant: "anaemia", type: "keyword", question: "What haemoglobin threshold defines anaemia in non-pregnant women?" },
  { id: "q14", relevant: "anaemia", type: "paraphrase", question: "I feel weak, look pale, get breathless on stairs and my nails break easily. Could low iron in my blood be the reason?" },
  { id: "q15", relevant: "hypothyroidism", type: "keyword", question: "How is hypothyroidism treated with levothyroxine and monitored with TSH?" },
  { id: "q16", relevant: "hypothyroidism", type: "paraphrase", question: "I'm gaining weight, always feel cold, constipated and sluggish. Which gland in the neck might be underactive?" },
  { id: "q17", relevant: "asthma", type: "keyword", question: "What does GINA recommend about inhaled corticosteroids and reliever inhalers in asthma?" },
  { id: "q18", relevant: "asthma", type: "paraphrase", question: "My child wheezes and gets a tight chest at night and when running. What long-term airway condition is this?" },
  { id: "q19", relevant: "heart-attack", type: "keyword", question: "What are the warning signs of a myocardial infarction?" },
  { id: "q20", relevant: "heart-attack", type: "paraphrase", question: "Crushing pressure in the middle of the chest spreading to the left arm and jaw, with cold sweat. What should be done right away?" },
  { id: "q21", relevant: "stroke", type: "keyword", question: "What does BE-FAST stand for in stroke recognition?" },
  { id: "q22", relevant: "stroke", type: "paraphrase", question: "My grandfather's face suddenly drooped on one side and he couldn't get his words out. What is happening to his brain?" },
  { id: "q23", relevant: "dehydration-ors", type: "keyword", question: "How should low-osmolarity ORS and zinc be used for diarrhoea in children?" },
  { id: "q24", relevant: "dehydration-ors", type: "paraphrase", question: "My toddler has had watery loose motions all day, a dry mouth and very few wet nappies. What drink should we give to replace lost fluids?" },
  { id: "q25", relevant: "fever-adults", type: "keyword", question: "When should an adult with fever seek medical care, and what are the red-flag signs?" },
  { id: "q26", relevant: "fever-adults", type: "paraphrase", question: "My temperature has been 103 F for four days. At what point should I stop waiting it out at home?" },
  { id: "q27", relevant: "migraine", type: "keyword", question: "What are the features of migraine with aura and what causes medication-overuse headache?" },
  { id: "q28", relevant: "migraine", type: "paraphrase", question: "I get throbbing pain on one side of my head with nausea, and bright lights make it worse. What kind of headache is this?" },
  { id: "q29", relevant: "antibiotics", type: "keyword", question: "How does misuse of antibiotics drive antimicrobial resistance?" },
  { id: "q30", relevant: "antibiotics", type: "paraphrase", question: "Should I take leftover tablets from my last chest infection for this common cold?" },
  { id: "q31", relevant: "influenza", type: "keyword", question: "When should oseltamivir be started for influenza, and who is at high risk?" },
  { id: "q32", relevant: "influenza", type: "paraphrase", question: "Sudden high temperature, body aches and dry cough in winter. Does the yearly jab protect against this?" },
  { id: "q33", relevant: "covid19", type: "keyword", question: "What are the emergency warning signs of COVID-19?" },
  { id: "q34", relevant: "covid19", type: "paraphrase", question: "I suddenly can't taste or smell anything and have a cough. Which coronavirus illness should I test for?" },
  { id: "q35", relevant: "hepatitis-b", type: "keyword", question: "When should the hepatitis B birth dose vaccine be given, and what does HBsAg testing show?" },
  { id: "q36", relevant: "hepatitis-b", type: "paraphrase", question: "Can a liver virus pass from a mother to her newborn and later cause scarring or cancer of the liver?" },
  { id: "q37", relevant: "chikungunya", type: "keyword", question: "What causes chikungunya joint pain and how long does it last?" },
  { id: "q38", relevant: "chikungunya", type: "paraphrase", question: "After mosquito bites I got a fever and now my wrists and ankles ache so badly I can barely walk, for weeks. What infection is this?" },
  { id: "q39", relevant: "pneumonia", type: "keyword", question: "What are the danger signs of pneumonia in young children?" },
  { id: "q40", relevant: "pneumonia", type: "paraphrase", question: "My lungs feel full of fluid, I cough up thick phlegm and it hurts to breathe in. What infection of the air sacs is this?" },
  { id: "q41", relevant: "uti", type: "keyword", question: "What are the symptoms of cystitis and when does a urinary tract infection reach the kidneys?" },
  { id: "q42", relevant: "uti", type: "paraphrase", question: "It burns every time I pee and I keep needing to go. What bladder infection could this be?" },
  { id: "q43", relevant: "osteoporosis", type: "keyword", question: "What DEXA T-score indicates osteoporosis?" },
  { id: "q44", relevant: "osteoporosis", type: "paraphrase", question: "My mother broke her wrist in a minor fall after menopause. Could her bones have become thin and fragile?" },
  { id: "q45", relevant: "cholesterol", type: "keyword", question: "What is the difference between LDL and HDL cholesterol, and how do statins help?" },
  { id: "q46", relevant: "cholesterol", type: "paraphrase", question: "My blood fat report came back high. Can fatty deposits clog my arteries even if I feel completely fine?" },
  { id: "q47", relevant: "gestational-diabetes", type: "keyword", question: "When is the OGTT done to screen for gestational diabetes?" },
  { id: "q48", relevant: "gestational-diabetes", type: "paraphrase", question: "My sugar test was high when I was six months pregnant. What does this mean for my baby and for me after delivery?" },
  { id: "q49", relevant: "vitamin-d", type: "keyword", question: "What 25-hydroxyvitamin D level counts as deficiency, and what are rickets and osteomalacia?" },
  { id: "q50", relevant: "vitamin-d", type: "paraphrase", question: "I work night shifts indoors and hardly see the sun, and my bones ache. Could I be short of the sunshine vitamin?" },
];
