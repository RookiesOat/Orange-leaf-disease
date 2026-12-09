import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../lib/generated/prisma/client";
import { createPgAdapter } from "../lib/db-adapter";

const prisma = new PrismaClient({ adapter: createPgAdapter() });

type Seed = {
  label: string;
  nameTh: string;
  category: "DISEASE" | "HEALTHY" | "UNKNOWN";
  severity: string;
  symptoms: string;
  treatment: string;
};

// label ต้องตรงกับชื่อคลาสของโมเดล Edge Impulse ทุกตัวอักษร
const diseases: Seed[] = [
  {
    label: "Powdery_Mildew",
    nameTh: "โรคราแป้ง",
    category: "DISEASE",
    severity: "เฝ้าระวัง",
    symptoms:
      "เกิดจากเชื้อรา Oidium sp. พบผงสีขาวคล้ายแป้งบนใบอ่อน ยอดอ่อน และผลอ่อน โดยเฉพาะด้านบนของใบ ใบที่เป็นโรคจะบิดงอ หงิกงอ ขนาดเล็กลง และอาจเหลืองแล้วร่วง ระบาดมากในช่วงอากาศเย็น แห้ง มีความชื้นสัมพัทธ์สูงตอนกลางคืน (ปลายฝนถึงฤดูหนาว)",
    treatment:
      "1) ตัดแต่งกิ่งให้ทรงพุ่มโปร่ง แสงแดดส่องถึง ลดความชื้นในทรงพุ่ม\n2) เก็บใบและยอดที่เป็นโรครุนแรงไปทำลายนอกแปลง\n3) พ่นกำมะถันผง (sulfur 80% WP) อัตรา 30–40 กรัม/น้ำ 20 ลิตร (หลีกเลี่ยงการพ่นช่วงอากาศร้อนจัดเกิน 32°C)\n4) กรณีระบาดมาก ใช้สารกลุ่มไตรอะโซล เช่น ไตรฟอรีน หรือเฮกซะโคนาโซล ตามอัตราฉลาก พ่นซ้ำทุก 7–10 วัน และสลับกลุ่มสารเพื่อป้องกันเชื้อดื้อยา\n5) ทางเลือกชีวภัณฑ์: เชื้อแบคทีเรีย Bacillus subtilis พ่นช่วงเย็น",
  },
  {
    label: "Shot_Hole",
    nameTh: "โรคใบจุดรู",
    category: "DISEASE",
    severity: "เฝ้าระวัง",
    symptoms:
      "เริ่มจากจุดแผลกลมเล็กสีน้ำตาลหรือม่วงแดงบนใบ ขอบแผลมีวงสีเหลืองซีด ต่อมาเนื้อเยื่อกลางแผลแห้งและหลุดออก ทำให้ใบเป็นรูพรุนคล้ายถูกยิงด้วยลูกปราย ใบที่เป็นรุนแรงจะเหลืองและร่วงก่อนกำหนด มักเกี่ยวข้องกับเชื้อราหรือแบคทีเรียที่ระบาดในช่วงฝนตกชุก",
    treatment:
      "1) เก็บกวาดใบที่ร่วงและตัดกิ่งที่เป็นโรคไปเผาหรือฝังทำลาย\n2) หลีกเลี่ยงการให้น้ำแบบสปริงเกอร์ที่ทำให้ใบเปียกนาน ให้น้ำบริเวณโคนต้นแทน\n3) พ่นสารประกอบทองแดง เช่น คอปเปอร์ออกซีคลอไรด์ หรือคอปเปอร์ไฮดรอกไซด์ ตามอัตราฉลาก ทุก 7–14 วันในช่วงฝนตกชุก\n4) กรณีเกิดจากเชื้อรา ใช้แมนโคเซบ หรือคลอโรทาโลนิล สลับกันตามคำแนะนำ\n5) บำรุงต้นให้แข็งแรงด้วยปุ๋ยสมดุล ไม่ใส่ไนโตรเจนมากเกินไป",
  },
  {
    label: "blackspotted_orange",
    nameTh: "โรคจุดดำบนผลส้ม",
    category: "DISEASE",
    severity: "รุนแรง",
    symptoms:
      "เกิดจากเชื้อรา Phyllosticta citricarpa (Guignardia citricarpa) พบจุดแผลกลมสีดำหรือน้ำตาลเข้มบนผิวผล ขอบแผลนูนสีน้ำตาลแดง กลางแผลยุบสีเทา อาจพบจุดเม็ดสีดำเล็ก ๆ (pycnidia) กลางแผล แผลมักปรากฏเมื่อผลใกล้แก่ ทำให้ผิวผลไม่สวย ราคาตก และผลอาจร่วงก่อนเก็บเกี่ยว",
    treatment:
      "1) เก็บผลและใบที่เป็นโรคที่ร่วงใต้ทรงพุ่มไปทำลาย เพราะเป็นแหล่งสะสมเชื้อ\n2) คลุมโคนต้นด้วยฟางหรือหญ้าแห้งเพื่อลดการกระเด็นของสปอร์จากใบร่วง\n3) พ่นสารป้องกันกำจัดเชื้อรากลุ่มทองแดง หรือแมนโคเซบ ตั้งแต่ระยะติดผลอ่อน ทุก 3–4 สัปดาห์\n4) ใช้สารกลุ่มสโตรบิลูริน เช่น อะซอกซีสโตรบิน สลับกับกลุ่มอื่นตามฉลาก\n5) ตัดแต่งกิ่งแห้งที่ตายแล้วออก ซึ่งเป็นแหล่งสะสมเชื้อ และคัดแยกผลที่เป็นโรคหลังเก็บเกี่ยว",
  },
  {
    label: "canker_leaf",
    nameTh: "โรคแคงเกอร์บนใบส้ม",
    category: "DISEASE",
    severity: "รุนแรง",
    symptoms:
      "เกิดจากเชื้อแบคทีเรีย Xanthomonas citri subsp. citri แผลเริ่มเป็นจุดฉ่ำน้ำเล็ก ๆ ต่อมานูนขึ้น ผิวแผลแตกเป็นสะเก็ดแข็งสีน้ำตาลอ่อนถึงน้ำตาลเข้ม ขอบแผลมีวงสีเหลือง (halo) ล้อมรอบ เห็นได้ทั้งด้านบนและด้านล่างใบ ระบาดรุนแรงในช่วงฝนตกและลมแรง และมักเข้าทำลายทางรอยแผลที่หนอนชอนใบกัดกิน",
    treatment:
      "1) ตัดแต่งกิ่ง ใบ ที่เป็นโรคไปเผาทำลาย แล้วฆ่าเชื้อเครื่องมือด้วยแอลกอฮอล์ 70% หรือน้ำยาฟอกขาว\n2) ป้องกันกำจัดหนอนชอนใบในช่วงแตกใบอ่อน เช่น ใช้อิมิดาโคลพริด หรือปิโตรเลียมสเปรย์ออยล์ เพื่อลดรอยแผลที่เป็นทางเข้าของเชื้อ\n3) พ่นสารประกอบทองแดง (คอปเปอร์ไฮดรอกไซด์ / คอปเปอร์ออกซีคลอไรด์) ทุก 7–10 วันในช่วงแตกใบอ่อนและฤดูฝน\n4) ปลูกไม้บังลมรอบแปลงเพื่อลดการแพร่กระจายของเชื้อโดยลมและฝน\n5) ใช้กิ่งพันธุ์ปลอดโรคจากแหล่งที่เชื่อถือได้",
  },
  {
    label: "canker_orange",
    nameTh: "โรคแคงเกอร์บนผลส้ม",
    category: "DISEASE",
    severity: "รุนแรง",
    symptoms:
      "เกิดจากเชื้อแบคทีเรีย Xanthomonas citri subsp. citri เช่นเดียวกับบนใบ พบแผลนูนแข็งสีน้ำตาล ผิวแผลขรุขระคล้ายตกสะเก็ดบนผิวผล บางแผลมีวงสีเหลืองหรือฉ่ำน้ำรอบขอบ แผลอาจรวมกันเป็นแผ่นใหญ่ ผลที่เป็นโรครุนแรงจะแตก ร่วงก่อนกำหนด และไม่สามารถจำหน่ายเป็นผลสดคุณภาพได้",
    treatment:
      "1) เก็บผลที่เป็นโรค ทั้งบนต้นและที่ร่วง ไปฝังหรือเผาทำลายนอกแปลง\n2) พ่นสารประกอบทองแดงตั้งแต่ระยะกลีบดอกร่วงและผลอ่อน ทุก 2–3 สัปดาห์ โดยเฉพาะก่อนฝนตก\n3) ควบคุมหนอนชอนใบและแมลงที่ทำให้ผิวผลเกิดแผล\n4) ปลูกไม้บังลม และหลีกเลี่ยงการเข้าทำงานในแปลงขณะต้นเปียก เพื่อลดการแพร่เชื้อ\n5) ทำความสะอาดเครื่องมือ ตะกร้า และรถขนส่งระหว่างแปลง",
  },
  {
    label: "citrus_yellow_leaf",
    nameTh: "โรคใบเหลืองส้ม / โรคกรีนนิ่ง",
    category: "DISEASE",
    severity: "รุนแรง",
    symptoms:
      "โรคกรีนนิ่ง (Huanglongbing, HLB) เกิดจากเชื้อแบคทีเรีย Candidatus Liberibacter asiaticus ในท่ออาหาร ถ่ายทอดโดยเพลี้ยไก่แจ้ส้ม (Diaphorina citri) ใบเหลืองด่างไม่สมมาตร (blotchy mottle) ทั้งสองข้างของเส้นกลางใบ ใบเล็ก ตั้งชี้ขึ้น เส้นใบอาจหนาและเป็นสีเหลือง ผลเล็ก เบี้ยว ด้านก้นผลยังเขียวแม้ผลแก่ รสเปรี้ยวขม เมล็ดลีบ ต้นทรุดโทรมและตายในที่สุด ยังไม่มีวิธีรักษาให้หายขาด",
    treatment:
      "1) ขุดต้นที่ติดเชื้อชัดเจนออกและทำลายทันที เพื่อตัดแหล่งเชื้อ (ไม่สามารถรักษาให้หายได้)\n2) ควบคุมเพลี้ยไก่แจ้ส้มอย่างเข้มงวด โดยเฉพาะช่วงแตกยอดอ่อน ใช้ปิโตรเลียมสเปรย์ออยล์ อิมิดาโคลพริด หรือไทอะมีทอกแซม สลับกลุ่มสารตามฉลาก\n3) ใช้กิ่งพันธุ์ปลอดโรคที่ผลิตในโรงเรือนกันแมลงเท่านั้น\n4) กำจัดพืชอาศัยของเพลี้ยไก่แจ้ เช่น ต้นแก้ว (Murraya paniculata) รอบแปลง\n5) บำรุงต้นด้วยปุ๋ยและธาตุอาหารรอง (สังกะสี แมงกานีส แมกนีเซียม) ทางใบ เพื่อยืดอายุต้นที่เริ่มแสดงอาการ\n*หมายเหตุ: อาการใบเหลืองอาจเกิดจากการขาดธาตุอาหาร (ไนโตรเจน แมกนีเซียม สังกะสี) ได้เช่นกัน ควรส่งตัวอย่างตรวจยืนยันเชื้อที่ห้องปฏิบัติการของกรมวิชาการเกษตร",
  },
  {
    label: "fresh_orange",
    nameTh: "ผลส้มสดสมบูรณ์",
    category: "HEALTHY",
    severity: "ปกติ",
    symptoms:
      "ผลส้มมีผิวเรียบ สีส้มหรือส้มอมเหลืองสม่ำเสมอตามสายพันธุ์ ผิวมันเงา ต่อมน้ำมันเต็ม ไม่มีจุดแผล รอยช้ำ หรือรอยแมลงกัด ขั้วผลสด ผลแน่น มีน้ำหนักดี พร้อมเก็บเกี่ยวหรือจำหน่าย",
    treatment:
      "1) เก็บเกี่ยวในช่วงเช้าที่อากาศเย็น ใช้กรรไกรตัดขั้วให้ชิดผล หลีกเลี่ยงการดึงผลซึ่งทำให้ขั้วฉีก\n2) วางผลในภาชนะบุรองอย่างนุ่มนวล ไม่โยน เพื่อป้องกันรอยช้ำที่เป็นทางเข้าของเชื้อรา\n3) คัดแยกผลที่มีแผลออกก่อนบรรจุ และเก็บรักษาในที่ร่มเย็น อากาศถ่ายเท\n4) รักษาระดับการดูแลแปลงตามปกติ ทั้งการให้น้ำ ปุ๋ย และการเฝ้าระวังโรค-แมลง",
  },
  {
    label: "green_orange",
    nameTh: "ผลส้มเขียว / ผลอ่อน",
    category: "HEALTHY",
    severity: "ปกติ",
    symptoms:
      "ผลส้มยังมีผิวสีเขียว อยู่ในระยะการเจริญเติบโตหรือยังไม่แก่เต็มที่ ผิวเรียบ ไม่มีจุดแผลผิดปกติ (ส้มบางพันธุ์ในเขตร้อน เช่น ส้มเขียวหวาน อาจยังมีผิวเขียวแม้แก่แล้ว ให้พิจารณาอายุผลและความหวานประกอบ)",
    treatment:
      "1) ยังไม่ควรเก็บเกี่ยว ให้ผลพัฒนาจนครบอายุตามพันธุ์ (โดยทั่วไป 8–10 เดือนหลังดอกบาน)\n2) ช่วงผลขยายตัว ให้น้ำสม่ำเสมอ ไม่ปล่อยให้ดินแห้งสลับเปียกมาก เพื่อป้องกันผลแตก\n3) ใส่ปุ๋ยสูตรเน้นโพแทสเซียม (เช่น 13-13-21) ช่วงก่อนเก็บเกี่ยว 1–2 เดือน เพื่อเพิ่มความหวานและคุณภาพผล\n4) เฝ้าระวังแมลงวันผลไม้ หนอนเจาะผล และโรคจุดดำ/แคงเกอร์ที่มักเข้าทำลายผลอ่อน",
  },
  {
    label: "healthy_leaf",
    nameTh: "ใบส้มปกติสมบูรณ์",
    category: "HEALTHY",
    severity: "ปกติ",
    symptoms:
      "ใบมีสีเขียวเข้มสม่ำเสมอ ผิวใบเรียบเป็นมัน ขนาดและรูปทรงปกติตามสายพันธุ์ ไม่มีจุดแผล ผงสีขาว รอยด่างเหลือง รอยชอนของหนอน หรือการบิดเบี้ยวของใบ",
    treatment:
      "1) ดูแลต่อเนื่องตามปกติ: ให้น้ำสม่ำเสมอ ใส่ปุ๋ยอินทรีย์ร่วมกับปุ๋ยเคมีตามระยะการเจริญเติบโต\n2) สำรวจแปลงอย่างน้อยสัปดาห์ละครั้ง โดยเฉพาะช่วงแตกใบอ่อน เพื่อเฝ้าระวังหนอนชอนใบ เพลี้ยไก่แจ้ และโรคแคงเกอร์\n3) ตัดแต่งกิ่งหลังเก็บเกี่ยวให้ทรงพุ่มโปร่ง\n4) รักษาความสะอาดแปลง กำจัดวัชพืชและเศษพืชที่เป็นแหล่งสะสมโรค",
  },
  {
    label: "rotten_orange",
    nameTh: "ผลส้มเน่าเสีย",
    category: "DISEASE",
    severity: "รุนแรง",
    symptoms:
      "ผลนิ่ม ฉ่ำน้ำ มีกลิ่นเหม็นเปรี้ยว ผิวผลเปลี่ยนเป็นสีน้ำตาล อาจพบเส้นใยและสปอร์ราสีเขียว (Penicillium digitatum – ราเขียว) สีฟ้าอมเขียว (Penicillium italicum – ราน้ำเงิน) หรือสีขาว-ดำ มักเกิดจากเชื้อราเข้าทางบาดแผลระหว่างเก็บเกี่ยว ขนส่ง หรือจากผลที่สุกงอมเกินไป และแพร่สู่ผลข้างเคียงได้รวดเร็ว",
    treatment:
      "1) คัดแยกผลเน่าออกทันทีและนำไปทำลายหรือฝังให้ห่างจากแปลงและโรงคัดบรรจุ อย่านำไปกองไว้ใต้ทรงพุ่ม\n2) เก็บเกี่ยวอย่างระมัดระวังเพื่อลดบาดแผลที่ผิวผล ไม่เก็บผลขณะผิวเปียก\n3) ล้างผลด้วยน้ำสะอาด หรือจุ่มสารป้องกันเชื้อราหลังเก็บเกี่ยวที่ได้รับอนุญาต (เช่น อิมาซาลิล ไทอาเบนดาโซล) ตามคำแนะนำ\n4) ทำความสะอาดตะกร้า ภาชนะ และห้องเก็บด้วยน้ำยาฆ่าเชื้อ\n5) เก็บรักษาผลในที่เย็น (ประมาณ 5–8°C สำหรับส้มเขียวหวาน) อากาศถ่ายเท และไม่วางซ้อนกันแน่นเกินไป",
  },
  {
    label: "unknows",
    nameTh: "ไม่สามารถระบุได้ / ไม่ใช่ใบหรือผลส้ม",
    category: "UNKNOWN",
    severity: "-",
    symptoms:
      "ภาพที่ถ่ายอาจไม่ชัดเจน มืดหรือสว่างเกินไป อยู่ไกลเกินไป หรือไม่ใช่ใบหรือผลส้ม ระบบจึงไม่สามารถวินิจฉัยได้",
    treatment:
      "1) ขยับกล้องเข้าใกล้ใบหรือผลส้มให้เต็มกรอบเล็ง\n2) ถ่ายในที่ที่มีแสงสว่างเพียงพอ หลีกเลี่ยงแสงย้อน\n3) ถือกล้องให้นิ่ง แตะเพื่อโฟกัสก่อนสแกน\n4) ถ่ายใบหรือผลทีละหนึ่งชิ้น บนพื้นหลังที่ไม่รก",
  },
];

type SeedEn = {
  nameEn: string;
  categoryEn: string;
  severityEn: string;
  symptomsEn: string;
  treatmentEn: string;
};

const CATEGORY_EN = { DISEASE: "Disease / Disorder", HEALTHY: "Healthy", UNKNOWN: "Unknown" } as const;

// English content, keyed by model label
const english: Record<string, Omit<SeedEn, "categoryEn">> = {
  Powdery_Mildew: {
    nameEn: "Powdery Mildew",
    severityEn: "Watch",
    symptomsEn:
      "Caused by the fungus Oidium sp. A white, flour-like powder appears on young leaves, shoots and young fruit, mostly on the upper leaf surface. Infected leaves curl, twist, stay small and may yellow and drop. Outbreaks are worst in cool, dry weather with high night-time humidity (late rainy season into winter).",
    treatmentEn:
      "1) Prune to open the canopy so sunlight reaches inside and humidity drops.\n2) Remove heavily infected leaves and shoots and destroy them away from the orchard.\n3) Spray wettable sulfur (80% WP) at 30–40 g per 20 L of water; avoid spraying above 32°C.\n4) For severe outbreaks use a triazole fungicide such as triforine or hexaconazole at label rates, every 7–10 days, rotating fungicide groups to prevent resistance.\n5) Biological option: Bacillus subtilis, sprayed in the evening.",
  },
  Shot_Hole: {
    nameEn: "Shot Hole Leaf Spot",
    severityEn: "Watch",
    symptomsEn:
      "Small round brown to purplish-red spots appear on leaves with a pale yellow halo. The tissue in the centre dries and falls out, leaving leaves riddled with holes as if hit by shotgun pellets. Badly affected leaves yellow and drop early. Usually associated with fungal or bacterial pathogens during prolonged wet weather.",
    treatmentEn:
      "1) Rake up fallen leaves and cut out infected twigs; burn or bury them.\n2) Avoid overhead sprinklers that keep foliage wet; water at the base of the tree.\n3) Spray a copper fungicide (copper oxychloride or copper hydroxide) at label rates every 7–14 days during wet periods.\n4) If fungal, rotate mancozeb and chlorothalonil as recommended.\n5) Keep trees vigorous with balanced fertiliser; avoid excess nitrogen.",
  },
  blackspotted_orange: {
    nameEn: "Citrus Black Spot (Fruit)",
    severityEn: "Severe",
    symptomsEn:
      "Caused by the fungus Phyllosticta citricarpa (Guignardia citricarpa). Round black or dark-brown lesions form on the rind with raised reddish-brown margins and sunken grey centres, often with tiny black dots (pycnidia). Lesions usually appear as fruit approach maturity, spoiling appearance and market value, and can cause premature fruit drop.",
    treatmentEn:
      "1) Collect and destroy fallen infected fruit and leaves under the canopy – they are the main inoculum source.\n2) Mulch under trees with straw or dry grass to reduce spore splash from leaf litter.\n3) Spray copper or mancozeb from early fruit set, every 3–4 weeks.\n4) Rotate with a strobilurin such as azoxystrobin according to the label.\n5) Prune out dead wood, which harbours the fungus, and grade out infected fruit after harvest.",
  },
  canker_leaf: {
    nameEn: "Citrus Canker (Leaf)",
    severityEn: "Severe",
    symptomsEn:
      "Caused by the bacterium Xanthomonas citri subsp. citri. Lesions start as small water-soaked spots, then become raised, corky, light- to dark-brown scabs surrounded by a yellow halo, visible on both sides of the leaf. Spreads rapidly with wind-driven rain and often enters through feeding wounds made by the citrus leafminer.",
    treatmentEn:
      "1) Prune and burn infected twigs and leaves; disinfect tools with 70% alcohol or diluted bleach.\n2) Control citrus leafminer during flushing (e.g. imidacloprid or petroleum spray oil) to reduce entry wounds.\n3) Spray copper hydroxide or copper oxychloride every 7–10 days during new flushes and the rainy season.\n4) Plant windbreaks around the orchard to limit spread by wind and rain.\n5) Use certified disease-free planting material.",
  },
  canker_orange: {
    nameEn: "Citrus Canker (Fruit)",
    severityEn: "Severe",
    symptomsEn:
      "Caused by Xanthomonas citri subsp. citri, as on leaves. Raised, hard, brown, rough scab-like lesions form on the rind, some with a yellow or water-soaked margin. Lesions may merge into large patches; badly affected fruit crack, drop early and cannot be sold as quality fresh fruit.",
    treatmentEn:
      "1) Remove infected fruit from the tree and the ground and bury or burn them away from the orchard.\n2) Spray copper from petal fall through young fruit, every 2–3 weeks, especially before rain.\n3) Control leafminer and other insects that wound the rind.\n4) Plant windbreaks and avoid working among wet trees to limit spread.\n5) Clean tools, crates and vehicles when moving between orchards.",
  },
  citrus_yellow_leaf: {
    nameEn: "Citrus Greening (HLB) / Yellow Leaf",
    severityEn: "Severe",
    symptomsEn:
      "Huanglongbing (HLB) is caused by the phloem bacterium Candidatus Liberibacter asiaticus and spread by the Asian citrus psyllid (Diaphorina citri). Leaves show asymmetric blotchy yellow mottling across the midrib, become small and upright, and veins may thicken and yellow. Fruit are small, lopsided, stay green at the stylar end, taste bitter-sour and have aborted seeds. Trees decline and eventually die. There is no cure.",
    treatmentEn:
      "1) Remove and destroy clearly infected trees promptly to eliminate the inoculum (they cannot be cured).\n2) Control the Asian citrus psyllid strictly, especially during flushing, rotating petroleum spray oil, imidacloprid or thiamethoxam per label.\n3) Plant only certified disease-free nursery trees grown under insect-proof screens.\n4) Remove psyllid host plants such as orange jasmine (Murraya paniculata) near the orchard.\n5) Apply foliar nutrients (zinc, manganese, magnesium) to prolong the productive life of early-symptom trees.\n*Note: Yellowing can also be caused by nutrient deficiency (N, Mg, Zn). Send samples to an official plant-disease laboratory to confirm HLB.",
  },
  fresh_orange: {
    nameEn: "Fresh Healthy Orange",
    severityEn: "Normal",
    symptomsEn:
      "Smooth rind with an even orange to yellow-orange colour typical of the variety, glossy with full oil glands, no lesions, bruises or insect damage. Fresh stem end; the fruit is firm and heavy – ready for harvest or sale.",
    treatmentEn:
      "1) Harvest in the cool morning; clip the stem close to the fruit instead of pulling, which tears the stem end.\n2) Place fruit gently into padded containers – bruises let rot fungi in.\n3) Grade out damaged fruit before packing and store in a cool, shaded, ventilated place.\n4) Keep up normal orchard care: irrigation, fertiliser and pest and disease monitoring.",
  },
  green_orange: {
    nameEn: "Green / Immature Orange",
    severityEn: "Normal",
    symptomsEn:
      "The rind is still green and the fruit is still developing or not fully mature. Smooth skin with no abnormal lesions. (Some tropical varieties, such as tangerines grown in Thailand, can stay green when ripe – also judge by fruit age and sweetness.)",
    treatmentEn:
      "1) Do not harvest yet; let fruit reach full maturity for the variety (usually 8–10 months after bloom).\n2) During fruit enlargement water evenly; avoid wide dry–wet swings that cause splitting.\n3) Apply a potassium-rich fertiliser (e.g. 13-13-21) 1–2 months before harvest to improve sweetness and quality.\n4) Watch for fruit flies, fruit borers, black spot and canker, which attack young fruit.",
  },
  healthy_leaf: {
    nameEn: "Healthy Citrus Leaf",
    severityEn: "Normal",
    symptomsEn:
      "Leaves are evenly dark green, smooth and glossy, of normal size and shape for the variety, with no spots, white powder, yellow mottling, leafminer trails or distortion.",
    treatmentEn:
      "1) Continue routine care: regular irrigation and organic plus mineral fertiliser according to growth stage.\n2) Scout the orchard at least weekly, especially during flushing, for leafminer, psyllids and canker.\n3) Prune after harvest to keep the canopy open.\n4) Keep the orchard clean by removing weeds and plant debris that harbour disease.",
  },
  rotten_orange: {
    nameEn: "Rotten Orange",
    severityEn: "Severe",
    symptomsEn:
      "The fruit is soft and watery with a sour, foul smell and brown rind. Green mould (Penicillium digitatum), blue mould (Penicillium italicum) or white-to-black fungal growth may be visible. Rot usually starts from wounds during harvest or transport, or in over-ripe fruit, and spreads quickly to neighbouring fruit.",
    treatmentEn:
      "1) Remove rotten fruit immediately and destroy or bury it away from the orchard and packing house – never pile it under trees.\n2) Harvest carefully to avoid rind wounds and do not pick wet fruit.\n3) Wash fruit with clean water or use an approved post-harvest fungicide dip (e.g. imazalil, thiabendazole) as directed.\n4) Disinfect crates, containers and storage rooms.\n5) Store fruit cool (about 5–8°C for tangerines), well ventilated and not packed too tightly.",
  },
  unknows: {
    nameEn: "Unidentifiable / Not a citrus leaf or fruit",
    severityEn: "-",
    symptomsEn:
      "The photo may be blurry, too dark or too bright, taken too far away, or not of a citrus leaf or fruit, so the system cannot make a diagnosis.",
    treatmentEn:
      "1) Move closer so the leaf or fruit fills the aiming frame.\n2) Shoot in good light and avoid backlighting.\n3) Hold the phone steady and tap to focus before scanning.\n4) Photograph one leaf or fruit at a time against an uncluttered background.",
  },
};

// Demo accounts (passwords are reset to these values every time the seed runs)
const users = [
  {
    username: "admin",
    password: "admin1234",
    role: "ADMIN" as const,
    fullName: "ผู้ดูแลระบบ (Admin)",
    farmName: null,
  },
  {
    username: "farmer1",
    password: "123456",
    role: "USER" as const,
    fullName: "สมชาย รักสวนส้ม",
    farmName: "สวนส้มสายน้ำผึ้งแปลง A",
  },
];

async function main() {
  for (const d of diseases) {
    const en = english[d.label];
    if (!en) throw new Error(`Missing English seed data for ${d.label}`);
    const data = { ...d, ...en, categoryEn: CATEGORY_EN[d.category] };
    await prisma.disease.upsert({ where: { label: d.label }, update: data, create: data });
  }
  console.log(`Seeded ${diseases.length} disease classes (TH + EN).`);

  for (const { password, ...u } of users) {
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.user.upsert({
      where: { username: u.username },
      update: { ...u, passwordHash },
      create: { ...u, passwordHash },
    });
  }
  // Global AI settings: create the single row with defaults, never overwrite an admin's choice.
  await prisma.appSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  console.log("Ensured AppSettings row (id 1); existing values kept.");

  console.log(`Seeded ${users.length} demo users: ${users.map((u) => u.username).join(", ")}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
