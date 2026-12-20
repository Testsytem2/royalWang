/* =====================================================================
   Royal Palace Portal — Data Store, Persistence & Optional Supabase Sync
   ===================================================================== */

const PALACE_STORAGE_KEY = 'royal_palace_portal_v1';
const PALACE_ADMIN_SESSION_KEY = 'royal_palace_admin_session';
const PALACE_PROFILE_KEY = 'royal_palace_active_profile';
const PALACE_SUPABASE_KEY = 'royal_palace_supabase_cfg';

const MASTER_ADMIN_PASSCODE = 'Gomahya';

const ADMIN_PERMISSION_DEFS = [
  { key: 'petitions', label: 'พิจารณาและแก้ไขฎีกา' },
  { key: 'venues', label: 'จัดการคำร้องขอใช้สถานที่' },
  { key: 'recruitment', label: 'จัดการรับสมัคร & ใบสมัคร' },
  { key: 'personnel', label: 'จัดการทะเบียนบุคลากร' },
  { key: 'resignations', label: 'พิจารณาแจ้งลาออก / พ้นหน้าที่' },
  { key: 'edicts', label: 'ออกราชโองการ ประกาศ & ปฏิทิน' },
  { key: 'treasury', label: 'จัดการพระคลังข้างที่' },
  { key: 'divisions', label: 'เพิ่ม/แก้ไข/ลบ หน่วยงานและหมวดงาน' },
  { key: 'canDelete', label: 'สิทธิ์ลบข้อมูลในหมวดที่ดูแล' },
  { key: 'sync', label: 'สำรองข้อมูล / เชื่อมต่อ Supabase' }
];

const SITE_PERMISSION_DEFS = [
  { key: 'allowPublicPersonnel', group: 'view', label: 'เปิดให้บุคคลทั่วไปเข้าดูหน้า "ทะเบียนบุคลากร"' },
  { key: 'allowPublicTreasury', group: 'view', label: 'เปิดให้บุคคลทั่วไปเข้าดูหน้า "ตรวจสอบพระคลังข้างที่"' },
  { key: 'allowPublicReports', group: 'view', label: 'เปิดให้บุคคลทั่วไปเข้าดูหน้า "รายงานและสถิติ"' },
  { key: 'allowPublicDivisions', group: 'view', label: 'เปิดให้บุคคลทั่วไปเข้าดูหน้า "หมวดงานภายในกรมวัง"' },
  { key: 'allowSubmitPetition', group: 'form', label: 'เปิดรับยื่น "ฎีกาถวาย" หน้าเว็บไซต์' },
  { key: 'allowSubmitRecruitment', group: 'form', label: 'เปิดรับส่ง "ใบสมัครบุคลากร" หน้าเว็บไซต์' },
  { key: 'allowSubmitVenue', group: 'form', label: 'เปิดรับยื่น "ขออนุญาตใช้สถานที่" หน้าเว็บไซต์' },
  { key: 'allowSubmitResignation', group: 'form', label: 'เปิดรับยื่น "แจ้งลาออก / พ้นหน้าที่" หน้าเว็บไซต์' },
  { key: 'allowSubmitDisbursement', group: 'form', label: 'เปิดรับยื่น "ขอเบิกจ่ายเงินพระคลัง" หน้าเว็บไซต์' },
  { key: 'allowRoleSwitch', group: 'system', label: 'อนุญาตให้ผู้ใช้ทั่วไปแก้ไขชื่อ/บทบาทโปรไฟล์มุมขวาบน' },
  { key: 'maintenanceMode', group: 'system', label: 'เปิดโหมดปิดปรับปรุงเว็บไซต์ชั่วคราว (เข้าได้เฉพาะผู้ดูแล)' }
];

const DEFAULT_PALACE_STATE = {
  siteSettings: {
    brandTitleEn: 'ROYAL PALACE',
    brandTitleTh: 'ระบบบริหารสำนักพระราชวัง',
    brandSub: 'ราชสำนักมั่นคง บริหารเป็นระบบ ใต้พระบารมี',
    heroQuote: '“เพื่อความสงบเรียบร้อยแห่งราชสำนัก\nและความสุขของราษฎร”',
    heroSub: 'ยินดีต้อนรับสู่ระบบบริหารงานกรมวัง สำนักพระราชวัง',
    sidebarQuote: '“ภายใต้ร่มพระบารมี\nราชสำนักจึงเจริญรุ่งเรือง”',
    footerTitle: 'กรมวัง สำนักพระราชวัง — Royal Palace Administration Portal',
    footerSub: 'ราชสำนักมั่นคง บริหารเป็นระบบ ใต้พระบารมี',
    orgTitle: 'กรมวัง',
    orgSectionTitle: 'หน่วยงานภายในกรมวัง',
    divisionsPageTitle: 'หน่วยงานและหมวดงานหลัก',
    divisionsPageSub: 'โครงสร้างการบังคับบัญชาและภารกิจของสำนักพระราชวัง',
    leadershipHeading: 'คณะผู้บริหารสำนักพระราชวัง (กรมวัง)'
  },
  sitePermissions: {
    allowPublicPersonnel: true,
    allowPublicTreasury: true,
    allowPublicReports: true,
    allowPublicDivisions: true,
    allowSubmitPetition: true,
    allowSubmitRecruitment: true,
    allowSubmitVenue: true,
    allowSubmitResignation: true,
    allowSubmitDisbursement: true,
    allowRoleSwitch: true,
    maintenanceMode: false,
    maintenanceMessage: 'ขณะนี้ระบบสำนักพระราชวังอยู่ระหว่างปรับปรุงและตรวจราชการประจำวัน กรุณาติดต่อเจ้ากรมวังหากมีราชการเร่งด่วน'
  },
  subAdmins: [],
  leadership: [
    { role: 'เจ้ากรมวัง', name: 'เจ้าหญิงวัง หลินหลัน', rank: 'จางกงจู่ (เจ้ากรมวัง)', division: 'กรมวัง (ส่วนกลาง)' },
    { role: 'รองเจ้ากรมวังคนที่ 1 — ฝ่ายใน', name: 'หม่อมเจ้าหญิง ซูเหยา', rank: 'จวิ้นจู่', division: 'หมวดพิธี' },
    { role: 'รองเจ้ากรมวังคนที่ 2 — งานราชการ', name: 'ท่านเจ้าคุณ เว่ยหมิง', rank: 'ขุนนางขั้นสอง', division: 'หมวดตำแหน่ง' }
  ],
  divisions: [
    {
      id: 'ceremony',
      name: 'หมวดพิธี',
      icon: 'fa-dharmachakra',
      head: 'หม่อมเจ้าหญิง ซูเหยา',
      summary: 'ดูแลพระราชพิธีบวงสรวง งานสมโภช การรับเสด็จ และระเบียบราชประเพณีฝ่ายใน',
      budgetAllocated: 250000
    },
    {
      id: 'rank',
      name: 'หมวดตำแหน่ง',
      icon: 'fa-id-badge',
      head: 'ท่านเจ้าคุณ เว่ยหมิง',
      summary: 'ดูแลทะเบียนข้าราชสำนัก การแต่งตั้งโยกย้าย ยศถาบรรดาศักดิ์ และการคัดเลือกบุคลากร',
      budgetAllocated: 180000
    },
    {
      id: 'works',
      name: 'หมวดโยธา',
      icon: 'fa-torii-gate',
      head: 'ขุนหลวง จ้าวอี้',
      summary: 'ดูแลการบำรุงรักษาท้องพระโรง ตำหนัก สวนหลวง และพิจารณาคำร้องขอใช้สถานที่',
      budgetAllocated: 200000
    },
    {
      id: 'treasury',
      name: 'หมวดพระคลัง',
      icon: 'fa-coins',
      head: 'ท่านหญิง เฉินหรูอี้',
      summary: 'ดูแลบัญชีพระคลังข้างที่ การเบิกจ่ายงบประมาณ เบี้ยหวัด และตรวจสอบความโปร่งใส',
      budgetAllocated: 120000
    }
  ],
  personnel: [
    { id: 'P-001', name: 'นางสาวลลินทร์ วงศ์ภักดี', position: 'เจ้าหน้าที่ฝ่ายพิธีการ', rank: 'จางซาย', division: 'หมวดพิธี', status: 'ปฏิบัติงาน', appointedDate: '12 ม.ค. 2569', note: 'ผู้เชี่ยวชาญลำดับขั้นตอนพระราชพิธีบวงสรวงและงานรับรองทูต' },
    { id: 'P-002', name: 'นายธนภัทร ศรีสวัสดิ์', position: 'เจ้าหน้าที่ฝ่ายการคลัง', rank: 'กงซุน', division: 'หมวดพระคลัง', status: 'ปฏิบัติงาน', appointedDate: '05 ก.พ. 2569', note: 'รับผิดชอบตรวจนับฎีกาเบิกจ่ายและบัญชีตำลึงประจำเดือน' },
    { id: 'P-003', name: 'นางสาวพิชญา สุขเกษม', position: 'เจ้าหน้าที่ฝ่ายทะเบียน', rank: 'กุ้ยหยุน', division: 'หมวดตำแหน่ง', status: 'ปฏิบัติงาน', appointedDate: '18 มี.ค. 2569', note: 'ดูแลสมุดทะเบียนข้าราชสำนักและประเมินผลการสอบคัดเลือก' },
    { id: 'P-004', name: 'ขุนหลวง จ้าวอี้', position: 'หัวหน้าหมวดโยธาและสถานที่', rank: 'ขุนนางขั้นสี่', division: 'หมวดโยธา', status: 'ปฏิบัติงาน', appointedDate: '01 ม.ค. 2569', note: 'กำกับดูแลความเรียบร้อยท้องพระโรง ตำหนักใหญ่ และสวนหลวง' },
    { id: 'P-005', name: 'นางกำนัล เหม่ยหลิง', position: 'นางกำนัลฝ่ายในอาวุโส', rank: 'ซ่างกง', division: 'หมวดพิธี', status: 'ปฏิบัติงาน', appointedDate: '22 เม.ย. 2569', note: 'ดูแลการจัดเตรียมเครื่องเสวยและงานถวายฎีกาประจำพระตำหนัก' },
    { id: 'P-006', name: 'นายภคพล รัตนโชติ', position: 'เสมียนบันทึกฎีกา', rank: 'ขุนหมื่น', division: 'กรมวัง (ส่วนกลาง)', status: 'ลาราชการ', appointedDate: '10 มิ.ย. 2569', note: 'อยู่ระหว่างลาราชการเพื่อศึกษาดูงานต่างหัวเมือง 7 วัน' }
  ],
  jobs: [
    { id: 'JOB-01', title: 'เจ้าหน้าที่ฝ่ายโหราศาสตร์และพิธี', division: 'หมวดพิธี', slots: 2, qualification: 'วุฒิราชการ / มีประสบการณ์งานพิธี', period: '15–25 ธ.ค. 2569', status: 'เปิดรับสมัคร', description: 'จัดทำฤกษ์ยามพระราชพิธี ประสานงานเครื่องบวงสรวง และกำกับลำดับพิธีการในท้องพระโรง' },
    { id: 'JOB-02', title: 'เจ้าหน้าที่ฝ่ายทะเบียนประวัติ', division: 'หมวดตำแหน่ง', slots: 1, qualification: 'วุฒิการศึกษา ม.ปลาย ขึ้นไป', period: '14–24 ธ.ค. 2569', status: 'เปิดรับสมัคร', description: 'บันทึกข้อมูลบุคลากร ออกเลขยศตำแหน่ง และจัดเตรียมหนังสือแต่งตั้งประจำเดือน' },
    { id: 'JOB-03', title: 'เจ้าหน้าที่ฝ่ายการคลัง', division: 'หมวดพระคลัง', slots: 1, qualification: 'วุฒิปริญญาตรี / ชำนาญบัญชี', period: '12–16 ธ.ค. 2569', status: 'ปิดรับสมัคร', description: 'ตรวจสอบเอกสารเบิกจ่าย จัดทำงบดุลตำลึง และสรุปรายรับ-รายจ่ายพระคลังข้างที่' },
    { id: 'JOB-04', title: 'นายช่างโยธาประจำตำหนัก', division: 'หมวดโยธา', slots: 2, qualification: 'มีความรู้ด้านสถาปัตยกรรมราชสำนัก', period: '10–30 ธ.ค. 2569', status: 'เปิดรับสมัคร', description: 'ตรวจตราบูรณะพระที่นั่ง สวนหลวง และจัดเตรียมสถานที่เมื่อมีคำร้องขอใช้พื้นที่' }
  ],
  applications: [
    { id: 'APP-201', jobId: 'JOB-01', jobTitle: 'เจ้าหน้าที่ฝ่ายโหราศาสตร์และพิธี', division: 'หมวดพิธี', applicantName: 'นางสาวอัญชลี มณีโชติ', contact: 'Discord: Anchalee#4821', reason: 'เคยช่วยงานพระราชพิธีประจำปีและสนใจงานจารีตประเพณีราชสำนัก', submittedAt: '14 ธ.ค. 2569', status: 'รอพิจารณา' }
  ],
  edicts: [
    {
      id: 'ED-001',
      type: 'ราชโองการ',
      title: 'ราชโองการแต่งตั้งข้าราชการใหม่',
      subtitle: 'แต่งตั้งนางกำนัลฝ่ายใน จำนวน 10 ราย',
      date: '15 พ.ย. 2569',
      featured: true,
      content: 'มีพระบรมราชโองการโปรดเกล้าฯ ให้แต่งตั้งนางกำนัลฝ่ายในผู้ผ่านการคัดเลือกจากหมวดตำแหน่ง จำนวน 10 ราย เข้าประจำการ ณ ตำหนักกลางและหมวดพิธี เพื่อปฏิบัติหน้าที่สนองเบื้องพระยุคลบาทด้วยความซื่อสัตย์สุจริต ตั้งแต่วันประกาศนี้เป็นต้นไป'
    },
    {
      id: 'ED-002',
      type: 'ประกาศ',
      title: 'ประกาศรับสมัครบุคลากร ตำแหน่งเจ้าหน้าที่หมวดพิธี',
      subtitle: 'เปิดรับสมัครผู้มีคุณสมบัติเหมาะสมเข้าปฏิบัติหน้าที่ในราชสำนัก',
      date: '14 ธ.ค. 2569',
      featured: false,
      content: 'ด้วยกรมวังมีความประสงค์เปิดรับสมัครข้าราชการในตำแหน่งเจ้าหน้าที่ฝ่ายโหราศาสตร์และพิธี จำนวน 2 อัตรา ผู้สนใจสามารถยื่นใบสมัครผ่านเมนู "รับสมัครบุคลากร" ได้ตั้งแต่บัดนี้จนถึงวันที่ 25 ธันวาคม 2569'
    },
    {
      id: 'ED-003',
      type: 'คำสั่ง',
      title: 'คำสั่งแต่งตั้งเจ้าหน้าที่กรมวังและจัดเวรยามท้องพระโรง',
      subtitle: 'มอบหมายหน้าที่ดูแลความเรียบร้อยภายในเขตพระราชฐาน',
      date: '12 ธ.ค. 2569',
      featured: false,
      content: 'อาศัยอำนาจตามระเบียบสำนักพระราชวัง ให้เจ้าหน้าที่หมวดโยธาและหมวดพิธีประสานการจัดเวรยามดูแลท้องพระโรงและสวนหลวงในช่วงการจัดงานพระราชพิธีประจำปีอย่างเคร่งครัด'
    },
    {
      id: 'ED-004',
      type: 'ประกาศ',
      title: 'ประกาศระเบียบการใช้สถานที่ภายในพระราชวัง',
      subtitle: 'แนวทางปฏิบัติการยื่นคำร้องขอใช้ท้องพระโรงและสวนหลวง',
      date: '10 ธ.ค. 2569',
      featured: false,
      content: 'หน่วยงานหรือบุคคลที่ประสงค์ขอใช้พื้นที่ในเขตพระราชฐาน ต้องยื่นคำร้องล่วงหน้าอย่างน้อย 3 วันผ่านระบบ "ขออนุญาตใช้สถานที่" และต้องได้รับอนุมัติจากเจ้ากรมวังหรือรองเจ้ากรมวังก่อนเข้าดำเนินการ'
    },
    {
      id: 'ED-005',
      type: 'ข่าวสาร',
      title: 'แจ้งกำหนดการพระราชพิธีประจำเดือนธันวาคม',
      subtitle: 'กำหนดพิธีบวงสรวงและประชุมใหญ่ขุนนางสำนักพระราชวัง',
      date: '08 ธ.ค. 2569',
      featured: false,
      content: 'ขอเชิญข้าราชสำนักทุกหมวดงานเตรียมพร้อมเข้าร่วมพระราชพิธีบวงสรวงประจำเดือน ณ ท้องพระโรง เวลา 09.00 น. โดยแต่งกายตามยศตำแหน่งอย่างพร้อมเพรียง'
    }
  ],
  petitions: [
    { id: 'PT-101', category: 'เรื่องสถานที่และสิ่งปลูกสร้าง', title: 'ขออนุมัติซ่อมแซมโคมไฟทางเดินสวนหลวง', applicant: 'ขุนหลวง จ้าวอี้ (หมวดโยธา)', details: 'โคมไฟศิลาบริเวณสะพานหยกชำรุด 4 จุด ควรซ่อมแซมก่อนงานเลี้ยงน้ำชาปลายเดือน', attachment: 'รายการประเมินวัสดุ.pdf', submittedAt: '14 ธ.ค. 2569', stage: 3, status: 'อนุมัติแล้ว', remark: 'ทรงเห็นชอบให้เบิกจ่ายจากหมวดโยธาได้' },
    { id: 'PT-102', category: 'เรื่องงบประมาณ', title: 'ขอจัดสรรงบประมาณเครื่องบวงสรวงพระราชพิธี', applicant: 'หม่อมเจ้าหญิง ซูเหยา (หมวดพิธี)', details: 'ขอเบิกงบประมาณจำนวน 45,000 ตำลึง สำหรับจัดเตรียมเครื่องสังเวยและบุปผาประดับท้องพระโรง', attachment: 'ใบเสนอราคารวม.pdf', submittedAt: '15 ธ.ค. 2569', stage: 2, status: 'อยู่ระหว่างพิจารณา', remark: 'อยู่ระหว่างตรวจสอบรายการกับหมวดพระคลัง' },
    { id: 'PT-103', category: 'เรื่องบุคลากร', title: 'ขอย้ายสังกัดเจ้าหน้าที่ฝึกหัดเข้าหมวดตำแหน่ง', applicant: 'ท่านเจ้าคุณ เว่ยหมิง (รองเจ้ากรมวัง)', details: 'เสนอขอรับเจ้าหน้าที่ฝึกหัด 2 นายเข้าช่วยงานจัดทำทะเบียนประวัติประจำปี', attachment: '', submittedAt: '15 ธ.ค. 2569', stage: 1, status: 'ยื่นคำร้อง', remark: 'รอเจ้ากรมวังตรวจรับเรื่อง' }
  ],
  venueRequests: [
    { id: 'VN-301', place: 'ท้องพระโรง', applicant: 'หมวดพิธี (งานพระราชพิธี)', date: '2569-12-20', time: '08.30 - 12.00 น.', purpose: 'จัดพระราชพิธีบวงสรวงประจำเดือนและเข้าเฝ้าทูลละอองธุลีพระบาท', status: 'อนุมัติแล้ว' },
    { id: 'VN-302', place: 'สวนหลวง', applicant: 'ตำหนักฝ่ายใน', date: '2569-12-24', time: '15.00 - 17.30 น.', purpose: 'จัดงานเลี้ยงน้ำชาต้อนรับอาคันตุกะและชมบุปผา', status: 'รอตรวจสอบ' }
  ],
  resignations: [
    { id: 'RS-401', type: 'ขอพักราชการชั่วคราว', applicant: 'นายภคพล รัตนโชติ', position: 'เสมียนบันทึกฎีกา (กรมวัง)', effectiveDate: '2569-12-10', reason: 'เดินทางไปศึกษาดูงานราชการต่างหัวเมืองเป็นเวลา 7 วัน', attachment: 'หนังสืออนุญาต.pdf', status: 'อนุมัติแล้ว' }
  ],
  treasuryTransactions: [
    { id: 'TR-501', date: '01 ธ.ค. 2569', title: 'งบประมาณสนับสนุนจากพระคลังหลวงประจำเดือน', type: 'รายรับ', category: 'งบประมาณแผ่นดิน', amount: 500000, actor: 'พระคลังหลวง', status: 'บันทึกแล้ว', note: 'โอนเข้างบดำเนินการสำนักพระราชวังงวดประจำเดือนธันวาคม' },
    { id: 'TR-502', date: '05 ธ.ค. 2569', title: 'รายได้ค่าธรรมเนียมและอากรตลาดเขตพระราชฐาน', type: 'รายรับ', category: 'อากรและผลประโยชน์', amount: 250000, actor: 'ท่านหญิง เฉินหรูอี้', status: 'บันทึกแล้ว', note: 'ส่งมอบเข้าคลังสำนักพระราชวังครบถ้วน' },
    { id: 'TR-503', date: '08 ธ.ค. 2569', title: 'จ่ายเบี้ยหวัดข้าราชสำนักและนางกำนัล', type: 'รายจ่าย', category: 'หมวดตำแหน่ง', amount: 220000, actor: 'นายธนภัทร ศรีสวัสดิ์', status: 'เบิกจ่ายแล้ว', note: 'จ่ายเบี้ยหวัดประจำเดือนครบทุกหมวดงาน' },
    { id: 'TR-504', date: '11 ธ.ค. 2569', title: 'ค่าบูรณะหลังคาตำหนักใหญ่และโคมไฟสวนหลวง', type: 'รายจ่าย', category: 'หมวดโยธา', amount: 115000, actor: 'ขุนหลวง จ้าวอี้', status: 'เบิกจ่ายแล้ว', note: 'จัดซื้อกระเบื้องเคลือบและอุปกรณ์ซ่อมบำรุง' },
    { id: 'TR-505', date: '13 ธ.ค. 2569', title: 'จัดเตรียมเครื่องบวงสรวงและแพรพรรณงานพระราชพิธี', type: 'รายจ่าย', category: 'หมวดพิธี', amount: 85000, actor: 'หม่อมเจ้าหญิง ซูเหยา', status: 'เบิกจ่ายแล้ว', note: 'จัดเตรียมสำหรับพระราชพิธีวันที่ 20 ธ.ค.' },
    { id: 'TR-506', date: '15 ธ.ค. 2569', title: 'ขอเบิกค่าจัดเลี้ยงอาคันตุกะ ณ สวนหลวง', type: 'รายจ่าย', category: 'หมวดพิธี', amount: 18000, actor: 'นางกำนัล เหม่ยหลิง', status: 'รออนุมัติ', note: 'รอตรวจสอบใบประมาณการค่าใช้จ่ายน้ำชาและขนมมงคล' }
  ],
  calendarEvents: [
    { id: 'EV-601', day: '20', month: 'ธ.ค. 69', title: 'พระราชพิธีบวงสรวงประจำเดือน', location: 'ณ ท้องพระโรง', time: 'เวลา 09.00 น.', category: 'พระราชพิธี', detail: 'ข้าราชสำนักทุกหมวดงานเข้าเฝ้าพร้อมกัน ณ ท้องพระโรง แต่งกายเต็มยศ' },
    { id: 'EV-602', day: '24', month: 'ธ.ค. 69', title: 'งานเลี้ยงน้ำชาชมบุปผาต้อนรับทูตานุทูต', location: 'ณ สวนหลวง', time: 'เวลา 15.00 น.', category: 'งานรับรอง', detail: 'หมวดพิธีและหมวดโยธาประสานเตรียมซุ้มรับรองและดนตรีบรรเลง' },
    { id: 'EV-603', day: '28', month: 'ธ.ค. 69', title: 'ประชุมสรุปบัญชีพระคลังข้างที่ปลายปี', location: 'ณ ตำหนักใหญ่', time: 'เวลา 13.30 น.', category: 'ประชุมราชการ', detail: 'หัวหน้าหมวดงานทั้ง 4 หมวดรายงานผลการดำเนินงานต่อเจ้ากรมวัง' }
  ],
  activityLogs: [
    { id: 'LOG-01', time: '15 ธ.ค. 2569 09:00', actor: 'เจ้าหญิงวัง หลินหลัน', action: 'เปิดระบบราชการ', detail: 'ระบบบริหารสำนักพระราชวังพร้อมให้บริการทุกหมวดงาน', refId: 'SYS' },
    { id: 'LOG-02', time: '15 ธ.ค. 2569 10:30', actor: 'หม่อมเจ้าหญิง ซูเหยา', action: 'ยื่นฎีกาถวาย', detail: 'ขอจัดสรรงบประมาณเครื่องบวงสรวงพระราชพิธี', refId: 'PT-102' }
  ]
};

let palaceState = loadPalaceState();

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function mergeStateWithDefaults(parsed) {
  const merged = deepClone(DEFAULT_PALACE_STATE);
  if (!parsed || typeof parsed !== 'object') return merged;
  Object.keys(merged).forEach((k) => {
    if (Array.isArray(merged[k]) && Array.isArray(parsed[k])) {
      merged[k] = parsed[k];
    } else if (merged[k] && typeof merged[k] === 'object' && !Array.isArray(merged[k]) && parsed[k] && typeof parsed[k] === 'object') {
      merged[k] = Object.assign({}, merged[k], parsed[k]);
    }
  });
  return merged;
}

function loadPalaceState() {
  try {
    const raw = localStorage.getItem(PALACE_STORAGE_KEY);
    if (!raw) {
      const fresh = deepClone(DEFAULT_PALACE_STATE);
      localStorage.setItem(PALACE_STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    return mergeStateWithDefaults(JSON.parse(raw));
  } catch (e) {
    return deepClone(DEFAULT_PALACE_STATE);
  }
}

let isServerBackendActive = false;
let serverSyncVersion = 0;
let serverPollTimer = null;
const palaceBroadcast = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('royal_palace_sync_v1') : null;

if (palaceBroadcast) {
  palaceBroadcast.onmessage = (event) => {
    if (event.data && event.data.type === 'state_update' && event.data.state) {
      palaceState = mergeStateWithDefaults(event.data.state);
      try {
        localStorage.setItem(PALACE_STORAGE_KEY, JSON.stringify(palaceState));
      } catch (e) {}
      if (typeof renderAllViews === 'function') renderAllViews();
    }
  };
}

function savePalaceState(skipRemote) {
  try {
    localStorage.setItem(PALACE_STORAGE_KEY, JSON.stringify(palaceState));
  } catch (e) {
    console.error('Failed saving local state:', e);
  }
  if (!skipRemote && palaceBroadcast) {
    try {
      palaceBroadcast.postMessage({ type: 'state_update', state: palaceState });
    } catch (e) {}
  }
  if (!skipRemote && isServerBackendActive) {
    pushPalaceStateToServer().catch(() => {});
  }
  if (!skipRemote && isSupabaseConnected) {
    pushPalaceStateToSupabase(false).catch(() => {});
  }
}

function getThaiDateTimeNow() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${getThaiDateShort()} ${hh}:${mm}`;
}

function logPalaceActivity(action, detail, refId, actorOverride) {
  palaceState.activityLogs = palaceState.activityLogs || [];
  const actor = actorOverride || (typeof getActiveProfile === 'function' ? getActiveProfile().name : 'ผู้ใช้งานระบบ');
  palaceState.activityLogs.unshift({
    id: `LOG-${Date.now().toString().slice(-5)}`,
    time: getThaiDateTimeNow(),
    actor,
    action,
    detail,
    refId: refId || '-'
  });
  if (palaceState.activityLogs.length > 150) {
    palaceState.activityLogs = palaceState.activityLogs.slice(0, 150);
  }
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

async function uploadAttachmentFile(file) {
  if (!file) return { name: '', url: '' };
  if (isServerBackendActive && window.location.protocol !== 'file:') {
    try {
      const dataBase64 = await fileToDataUrl(file);
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, dataBase64 })
      });
      if (res.ok) {
        const json = await res.json();
        if (json && json.ok) {
          return { name: json.filename || file.name, url: json.url || '' };
        }
      }
    } catch (e) {
      console.warn('Server upload fallback to local DataURL:', e);
    }
  }
  if (file.size <= 2 * 1024 * 1024) {
    try {
      const dataUrl = await fileToDataUrl(file);
      return { name: file.name, url: dataUrl };
    } catch (e) {}
  }
  return { name: file.name, url: '' };
}

async function initServerBackendSync() {
  if (window.location.protocol === 'file:') {
    return false;
  }
  try {
    const healthRes = await fetch('/api/health', { cache: 'no-store' });
    if (!healthRes.ok) return false;
    const health = await healthRes.json();
    if (!health || !health.ok) return false;

    isServerBackendActive = true;
    const stateRes = await fetch('/api/state', { cache: 'no-store' });
    if (stateRes.ok) {
      const payload = await stateRes.json();
      if (payload && payload.state) {
        palaceState = mergeStateWithDefaults(payload.state);
        serverSyncVersion = Number(payload.version || 0);
        savePalaceState(true);
        if (typeof renderAllViews === 'function') renderAllViews();
      } else {
        await pushPalaceStateToServer();
      }
    }

    updateSyncBanner(true, 'เชื่อมต่อฐานข้อมูลเซิร์ฟเวอร์กลาง (SQLite Real-time Sync) — ข้อมูลซิงค์ทุกเครื่อง');

    if (serverPollTimer) clearInterval(serverPollTimer);
    serverPollTimer = setInterval(async () => {
      if (!isServerBackendActive) return;
      try {
        const r = await fetch('/api/health', { cache: 'no-store' });
        if (!r.ok) return;
        const h = await r.json();
        if (h && Number(h.version || 0) > serverSyncVersion) {
          const sr = await fetch('/api/state', { cache: 'no-store' });
          if (sr.ok) {
            const sp = await sr.json();
            if (sp && sp.state) {
              palaceState = mergeStateWithDefaults(sp.state);
              serverSyncVersion = Number(sp.version || 0);
              savePalaceState(true);
              if (typeof renderAllViews === 'function') renderAllViews();
            }
          }
        }
      } catch (e) {}
    }, 3000);

    return true;
  } catch (e) {
    return false;
  }
}

async function pushPalaceStateToServer() {
  if (!isServerBackendActive) return;
  const res = await fetch('/api/state', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ state: palaceState })
  });
  if (res.ok) {
    const json = await res.json();
    if (json && json.version) {
      serverSyncVersion = Number(json.version);
    }
  }
}

function getThaiDateShort() {
  const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const now = new Date();
  const d = String(now.getDate()).padStart(2, '0');
  const m = months[now.getMonth()];
  const y = now.getFullYear() + 543;
  return `${d} ${m} ${y}`;
}

function formatNumber(num) {
  return Number(num || 0).toLocaleString('th-TH');
}

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ---------- Supabase Cloud & SQLite Dual Database Sync ---------- */
const DEFAULT_SUPABASE_CONFIG = {
  url: 'https://ufvoptbbijccklbxsyvp.supabase.co',
  publishableKey: 'sb_publishable_ziIeU3uK-RQ2ET3QDOhG0A_O-ESG_tw',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVmdm9wdGJiaWpjY2tsYnhzeXZwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMjYyMjUsImV4cCI6MjExMTcwMjIyNX0.PiKtpCFgd11cBItbxwF1ePGEoEjgMauAQSuJQKp7sRw',
  table: 'royal_palace_portal_state'
};

const SUPABASE_STATE_ROW_KEY = 'royal_palace_state';

let sbClient = null;
let sbChannel = null;
let sbPollTimer = null;
let isSupabaseConnected = false;
let supabaseStatusMessage = '';
let lastSupabaseUpdatedAt = '';

function getSupabaseCfg() {
  try {
    const raw = localStorage.getItem(PALACE_SUPABASE_KEY);
    if (raw) {
      const cfg = JSON.parse(raw);
      if (cfg && cfg.disabled === true) return null;
      const key = String((cfg && (cfg.publishableKey || cfg.anonKey)) || '').trim();
      if (cfg && cfg.url && key) {
        return {
          url: String(cfg.url).replace(/\/+$/, ''),
          publishableKey: String(cfg.publishableKey || key).trim(),
          anonKey: String(cfg.anonKey || key).trim(),
          table: String(cfg.table || 'royal_palace_portal_state').trim() || 'royal_palace_portal_state',
          _source: 'override'
        };
      }
    }
  } catch (e) {}

  if (DEFAULT_SUPABASE_CONFIG && DEFAULT_SUPABASE_CONFIG.url && (DEFAULT_SUPABASE_CONFIG.publishableKey || DEFAULT_SUPABASE_CONFIG.anonKey)) {
    return {
      url: String(DEFAULT_SUPABASE_CONFIG.url).replace(/\/+$/, ''),
      publishableKey: String(DEFAULT_SUPABASE_CONFIG.publishableKey || DEFAULT_SUPABASE_CONFIG.anonKey).trim(),
      anonKey: String(DEFAULT_SUPABASE_CONFIG.anonKey || DEFAULT_SUPABASE_CONFIG.publishableKey).trim(),
      table: String(DEFAULT_SUPABASE_CONFIG.table || 'royal_palace_portal_state').trim(),
      _source: 'embedded'
    };
  }
  return null;
}

function buildSupabaseHeaders(cfg, extra) {
  const apiKey = String((cfg && (cfg.publishableKey || cfg.anonKey)) || '').trim();
  const headers = { apikey: apiKey };
  if (apiKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  if (extra) Object.assign(headers, extra);
  return headers;
}

function getSupabaseSetupSql(tableName) {
  const tbl = String(tableName || 'royal_palace_portal_state').replace(/[^a-zA-Z0-9_]/g, '') || 'royal_palace_portal_state';
  return `CREATE TABLE IF NOT EXISTS public.${tbl} (
  key TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read ${tbl}" ON public.${tbl};
CREATE POLICY "Allow public read ${tbl}"
  ON public.${tbl} FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow public write ${tbl}" ON public.${tbl};
CREATE POLICY "Allow public write ${tbl}"
  ON public.${tbl} FOR ALL
  USING (true) WITH CHECK (true);

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE public.${tbl} TO anon, authenticated;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.${tbl};
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

NOTIFY pgrst, 'reload schema';`;
}

function formatSupabaseError(status, bodyText, tableName) {
  const msg = String(bodyText || '');
  if (status === 404 || msg.includes('42P01') || msg.includes('PGRST205') || msg.includes('relation ')) {
    return `ยังไม่พบตาราง "${tableName}" ใน Supabase (กรุณารันคำสั่ง SQL ด้านล่างใน Supabase > SQL Editor เพียงครั้งเดียว)`;
  }
  if (status === 401 || status === 403 || msg.includes('42501') || msg.toLowerCase().includes('row-level security')) {
    return `Supabase ปฏิเสธสิทธิ์เข้าถึง (RLS/GRANT) กรุณารันคำสั่ง SQL ด้านล่างอีกครั้ง`;
  }
  return `ไม่สามารถเชื่อมต่อ Supabase (${status || 'Network Error'})`;
}

function updateSyncBanner(online, text) {
  const dot = document.getElementById('syncDot');
  const lbl = document.getElementById('syncStatusText');
  if (dot) dot.classList.toggle('online', !!online);
  if (lbl) lbl.textContent = text;
}

function refreshSyncStatusIndicator() {
  if (isSupabaseConnected && isServerBackendActive) {
    updateSyncBanner(true, 'เชื่อมต่อฐานข้อมูล Supabase Cloud + SQLite Server เรียลไทม์แล้ว');
  } else if (isSupabaseConnected) {
    updateSyncBanner(true, `เชื่อมต่อฐานข้อมูล Supabase Cloud Real-time แล้ว (${getSupabaseCfg()?.table || 'royal_palace_portal_state'})`);
  } else if (isServerBackendActive) {
    updateSyncBanner(true, 'เชื่อมต่อฐานข้อมูล SQLite Server กลางแล้ว (ซิงค์เรียลไทม์)');
  } else {
    updateSyncBanner(false, 'โหมดฐานข้อมูลในเครื่อง (Local + Cross-Tab Sync) — พร้อมใช้งานทันที');
  }
}

async function pullFromSupabase(showNotify) {
  const cfg = getSupabaseCfg();
  if (!cfg || typeof fetch !== 'function') return false;
  try {
    const endpoint = `${cfg.url}/rest/v1/${encodeURIComponent(cfg.table)}?key=eq.${encodeURIComponent(SUPABASE_STATE_ROW_KEY)}&select=key,data,updated_at`;
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: buildSupabaseHeaders(cfg),
      cache: 'no-store'
    });
    const text = await res.text();
    if (!res.ok) {
      isSupabaseConnected = false;
      supabaseStatusMessage = formatSupabaseError(res.status, text, cfg.table);
      refreshSyncStatusIndicator();
      if (showNotify && typeof showToast === 'function') showToast(supabaseStatusMessage);
      return false;
    }

    const rows = JSON.parse(text || '[]');
    isSupabaseConnected = true;
    supabaseStatusMessage = `เชื่อมต่อ Supabase (${cfg.table}) สำเร็จ`;

    if (Array.isArray(rows) && rows.length > 0 && rows[0].data) {
      const remoteUpdated = rows[0].updated_at || '';
      if (!lastSupabaseUpdatedAt || remoteUpdated !== lastSupabaseUpdatedAt) {
        lastSupabaseUpdatedAt = remoteUpdated;
        palaceState = mergeStateWithDefaults(rows[0].data);
        savePalaceState(true);
        if (isServerBackendActive) pushPalaceStateToServer().catch(() => {});
        if (typeof renderAllViews === 'function') renderAllViews();
      }
      if (showNotify && typeof showToast === 'function') showToast('ดึงข้อมูลล่าสุดจาก Supabase เรียบร้อยแล้ว');
    } else {
      await pushPalaceStateToSupabase(showNotify);
    }

    refreshSyncStatusIndicator();
    return true;
  } catch (err) {
    isSupabaseConnected = false;
    supabaseStatusMessage = 'เชื่อมต่อ Supabase ไม่ได้ (ตรวจสอบอินเทอร์เน็ตหรือ URL)';
    refreshSyncStatusIndicator();
    if (showNotify && typeof showToast === 'function') showToast(supabaseStatusMessage);
    return false;
  }
}

async function pushPalaceStateToSupabase(showNotify) {
  const cfg = getSupabaseCfg();
  if (!cfg || typeof fetch !== 'function') return false;
  try {
    const nowIso = new Date().toISOString();
    const endpoint = `${cfg.url}/rest/v1/${encodeURIComponent(cfg.table)}?on_conflict=key`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: buildSupabaseHeaders(cfg, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=representation'
      }),
      body: JSON.stringify([{ key: SUPABASE_STATE_ROW_KEY, data: palaceState, updated_at: nowIso }])
    });
    const text = await res.text();
    if (!res.ok) {
      isSupabaseConnected = false;
      supabaseStatusMessage = formatSupabaseError(res.status, text, cfg.table);
      refreshSyncStatusIndicator();
      if (showNotify && typeof showToast === 'function') showToast(supabaseStatusMessage);
      return false;
    }
    isSupabaseConnected = true;
    lastSupabaseUpdatedAt = nowIso;
    supabaseStatusMessage = `บันทึกข้อมูลขึ้น Supabase (${cfg.table}) สำเร็จ`;
    refreshSyncStatusIndicator();
    if (showNotify && typeof showToast === 'function') showToast('ส่งข้อมูลทั้งหมดขึ้น Supabase เรียบร้อยแล้ว');
    return true;
  } catch (err) {
    supabaseStatusMessage = 'ส่งข้อมูลขึ้น Supabase ไม่สำเร็จ';
    if (showNotify && typeof showToast === 'function') showToast(supabaseStatusMessage);
    return false;
  }
}

async function initOptionalSupabase() {
  await initServerBackendSync();
  const cfg = getSupabaseCfg();
  if (!cfg) {
    supabaseStatusMessage = 'ปิดการเชื่อมต่อ Supabase ชั่วคราว';
    refreshSyncStatusIndicator();
    return;
  }

  const ok = await pullFromSupabase(false);
  if (ok && window.supabase) {
    try {
      const clientKey = cfg.anonKey || cfg.publishableKey;
      sbClient = window.supabase.createClient(cfg.url, clientKey);
      if (sbChannel) sbClient.removeChannel(sbChannel);
      sbChannel = sbClient
        .channel(`royal_palace_rt_${cfg.table}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: cfg.table }, (payload) => {
          if (payload.new && payload.new.key === SUPABASE_STATE_ROW_KEY && payload.new.data) {
            const incomingUpdated = payload.new.updated_at || '';
            if (incomingUpdated && incomingUpdated === lastSupabaseUpdatedAt) return;
            lastSupabaseUpdatedAt = incomingUpdated;
            palaceState = mergeStateWithDefaults(payload.new.data);
            savePalaceState(true);
            if (isServerBackendActive) pushPalaceStateToServer().catch(() => {});
            if (typeof renderAllViews === 'function') renderAllViews();
          }
        })
        .subscribe();
    } catch (e) {}
  }

  if (sbPollTimer) clearInterval(sbPollTimer);
  sbPollTimer = setInterval(() => {
    if (isSupabaseConnected) {
      pullFromSupabase(false);
    }
  }, 12000);
}
