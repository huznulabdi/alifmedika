-- ============================================================
-- KLINIK SEHAT PRIMA - Database Schema
-- Engine: MySQL 8.0+
-- ============================================================

CREATE DATABASE IF NOT EXISTS klinik_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE klinik_db;

-- ------------------------------------------------------------
-- USERS (Pasien + Admin)
-- ------------------------------------------------------------
CREATE TABLE users (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    email       VARCHAR(150) NOT NULL UNIQUE,
    password    VARCHAR(255) NOT NULL,
    phone       VARCHAR(20),
    nik         VARCHAR(20) UNIQUE,
    birthdate   DATE,
    gender      ENUM('L','P') DEFAULT 'L',
    address     TEXT,
    blood_type  ENUM('A','B','AB','O','') DEFAULT '',
    role        ENUM('user','admin') DEFAULT 'user',
    avatar      VARCHAR(255) DEFAULT 'default.png',
    is_active   TINYINT(1) DEFAULT 1,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------
-- DOCTORS
-- ------------------------------------------------------------
CREATE TABLE doctors (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    specialty   VARCHAR(100) NOT NULL,
    str_number  VARCHAR(50),
    photo       VARCHAR(255) DEFAULT 'doctor-default.png',
    bio         TEXT,
    experience  INT DEFAULT 0 COMMENT 'Years of experience',
    education   TEXT,
    email       VARCHAR(150),
    phone       VARCHAR(20),
    is_active   TINYINT(1) DEFAULT 1,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------
-- DOCTOR SCHEDULES
-- ------------------------------------------------------------
CREATE TABLE doctor_schedules (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id   INT NOT NULL,
    day_of_week ENUM('Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu') NOT NULL,
    start_time  TIME NOT NULL,
    end_time    TIME NOT NULL,
    quota       INT DEFAULT 20,
    room        VARCHAR(50) DEFAULT 'Poli Umum',
    is_active   TINYINT(1) DEFAULT 1,
    FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- SERVICES
-- ------------------------------------------------------------
CREATE TABLE services (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    category    VARCHAR(80),
    description TEXT,
    icon        VARCHAR(100) DEFAULT 'fas fa-stethoscope',
    price_min   DECIMAL(12,2) DEFAULT 0,
    price_max   DECIMAL(12,2) DEFAULT 0,
    is_active   TINYINT(1) DEFAULT 1,
    sort_order  INT DEFAULT 0,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------
-- REGISTRATIONS (Pendaftaran Pasien)
-- ------------------------------------------------------------
CREATE TABLE registrations (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    user_id         INT NOT NULL,
    doctor_id       INT NOT NULL,
    schedule_id     INT NOT NULL,
    reg_date        DATE NOT NULL,
    complaint       TEXT,
    status          ENUM('pending','confirmed','in_progress','done','cancelled') DEFAULT 'pending',
    payment_method  ENUM('bpjs','umum','asuransi') DEFAULT 'umum',
    bpjs_number     VARCHAR(30),
    notes           TEXT,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id)     REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (doctor_id)   REFERENCES doctors(id) ON DELETE CASCADE,
    FOREIGN KEY (schedule_id) REFERENCES doctor_schedules(id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- QUEUE (Antrian)
-- ------------------------------------------------------------
CREATE TABLE queues (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    registration_id INT NOT NULL UNIQUE,
    queue_number    VARCHAR(10) NOT NULL,
    queue_date      DATE NOT NULL,
    status          ENUM('waiting','called','in_progress','done','skip') DEFAULT 'waiting',
    called_at       TIMESTAMP NULL,
    done_at         TIMESTAMP NULL,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (registration_id) REFERENCES registrations(id) ON DELETE CASCADE,
    UNIQUE KEY unique_queue_day (queue_number, queue_date)
);

-- ------------------------------------------------------------
-- VISIT HISTORY / MEDICAL RECORDS
-- ------------------------------------------------------------
CREATE TABLE medical_records (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    registration_id INT NOT NULL,
    user_id         INT NOT NULL,
    doctor_id       INT NOT NULL,
    visit_date      DATE NOT NULL,
    diagnosis       TEXT,
    prescription    TEXT,
    notes           TEXT,
    weight          DECIMAL(5,2),
    height          DECIMAL(5,2),
    blood_pressure  VARCHAR(20),
    temperature     DECIMAL(4,1),
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (registration_id) REFERENCES registrations(id),
    FOREIGN KEY (user_id)         REFERENCES users(id),
    FOREIGN KEY (doctor_id)       REFERENCES doctors(id)
);

-- ------------------------------------------------------------
-- ARTICLES
-- ------------------------------------------------------------
CREATE TABLE articles (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    title       VARCHAR(255) NOT NULL,
    slug        VARCHAR(255) NOT NULL UNIQUE,
    content     LONGTEXT NOT NULL,
    excerpt     TEXT,
    thumbnail   VARCHAR(255) DEFAULT 'article-default.jpg',
    category    VARCHAR(80) DEFAULT 'Umum',
    author_id   INT NOT NULL,
    tags        VARCHAR(255),
    views       INT DEFAULT 0,
    status      ENUM('draft','published') DEFAULT 'draft',
    published_at TIMESTAMP NULL,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (author_id) REFERENCES users(id)
);

-- ------------------------------------------------------------
-- TESTIMONIALS
-- ------------------------------------------------------------
CREATE TABLE testimonials (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT,
    name        VARCHAR(100) NOT NULL,
    message     TEXT NOT NULL,
    rating      TINYINT DEFAULT 5,
    is_approved TINYINT(1) DEFAULT 0,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- ------------------------------------------------------------
-- NOTIFICATIONS
-- ------------------------------------------------------------
CREATE TABLE notifications (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT NOT NULL,
    title       VARCHAR(150) NOT NULL,
    message     TEXT NOT NULL,
    type        ENUM('info','success','warning','danger') DEFAULT 'info',
    is_read     TINYINT(1) DEFAULT 0,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ============================================================
-- DUMMY DATA
-- ============================================================

-- Admin & Users
INSERT INTO users (name, email, password, phone, nik, role, gender) VALUES
('Administrator', 'admin@klinik.com', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMqJqhCanDa0GsShJoRnU3S7hC', '081234567890', '1234567890123456', 'admin', 'L'),
('Budi Santoso', 'budi@email.com', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMqJqhCanDa0GsShJoRnU3S7hC', '081298765432', '3271011234560001', 'user', 'L'),
('Siti Rahma', 'siti@email.com', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMqJqhCanDa0GsShJoRnU3S7hC', '085612345678', '3271011234560002', 'user', 'P');
-- Default password for all: "password123"

-- Doctors
INSERT INTO doctors (name, specialty, str_number, bio, experience, education) VALUES
('dr. Andi Wijaya, Sp.PD', 'Penyakit Dalam', 'STR-001-2020', 'Dokter spesialis penyakit dalam dengan pengalaman lebih dari 10 tahun dalam menangani berbagai penyakit kronis.', 10, 'FK Universitas Indonesia, Spesialis Penyakit Dalam FKUI'),
('dr. Maya Kusuma, Sp.A', 'Anak', 'STR-002-2020', 'Dokter spesialis anak berpengalaman, ramah dan sabar dalam menangani pasien anak.', 8, 'FK Universitas Gadjah Mada, Spesialis Anak RSUP Dr. Sardjito'),
('dr. Reza Pratama, Sp.OG', 'Kandungan & Kebidanan', 'STR-003-2021', 'Spesialis obstetri dan ginekologi, berpengalaman dalam penanganan kehamilan risiko tinggi.', 12, 'FK Universitas Airlangga, Spesialis OG RSUD Dr. Soetomo'),
('dr. Hana Putri', 'Umum', 'STR-004-2022', 'Dokter umum yang melayani pemeriksaan umum, surat keterangan sehat, dan konsultasi kesehatan dasar.', 3, 'FK Universitas Hasanuddin'),
('dr. Fajar Nugroho, Sp.JP', 'Jantung & Pembuluh Darah', 'STR-005-2020', 'Spesialis kardiologi berpengalaman, ahli dalam penanganan hipertensi dan penyakit jantung koroner.', 15, 'FK Universitas Diponegoro, Spesialis JP RSUP Dr. Kariadi');

-- Schedules
INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, quota, room) VALUES
(1,'Senin','08:00','12:00',20,'Poli Penyakit Dalam'),
(1,'Rabu','13:00','17:00',20,'Poli Penyakit Dalam'),
(1,'Jumat','08:00','12:00',20,'Poli Penyakit Dalam'),
(2,'Selasa','08:00','12:00',25,'Poli Anak'),
(2,'Kamis','08:00','12:00',25,'Poli Anak'),
(2,'Sabtu','08:00','11:00',15,'Poli Anak'),
(3,'Senin','13:00','17:00',15,'Poli Kandungan'),
(3,'Rabu','08:00','12:00',15,'Poli Kandungan'),
(4,'Senin','08:00','21:00',50,'Poli Umum'),
(4,'Selasa','08:00','21:00',50,'Poli Umum'),
(4,'Rabu','08:00','21:00',50,'Poli Umum'),
(4,'Kamis','08:00','21:00',50,'Poli Umum'),
(4,'Jumat','08:00','21:00',50,'Poli Umum'),
(4,'Sabtu','08:00','14:00',30,'Poli Umum'),
(5,'Selasa','13:00','17:00',15,'Poli Jantung'),
(5,'Kamis','13:00','17:00',15,'Poli Jantung');

-- Services
INSERT INTO services (name, category, description, icon, price_min, price_max, sort_order) VALUES
('Poli Umum', 'Rawat Jalan', 'Pemeriksaan kesehatan umum, konsultasi dokter, dan penanganan penyakit ringan.', 'fas fa-stethoscope', 50000, 150000, 1),
//('Poli Anak', 'Rawat Jalan', 'Layanan kesehatan khusus anak dari bayi hingga remaja oleh dokter spesialis anak.', 'fas fa-baby', 100000, 250000, 2),
('Poli Penyakit Dalam', 'Rawat Jalan', 'Penanganan penyakit kronis seperti diabetes, hipertensi, dan gangguan pencernaan.', 'fas fa-heartbeat', 150000, 300000, 3),
('Laboratorium', 'Penunjang', 'Pemeriksaan darah lengkap, urine, dan berbagai tes laboratorium lainnya.', 'fas fa-flask', 50000, 600000, 4),
('Radiologi / X-Ray', 'Penunjang', 'Foto rontgen, USG, dan pemeriksaan radiologi digital.', 'fas fa-x-ray', 100000, 500000, 5),
('Apotek', 'Farmasi', 'Layanan farmasi dengan obat-obatan lengkap dan harga terjangkau.', 'fas fa-pills', 10000, 1000000, 6);

-- Articles
INSERT INTO articles (title, slug, content, excerpt, category, author_id, status, published_at) VALUES
('Tips Menjaga Kesehatan di Musim Hujan', 'tips-menjaga-kesehatan-musim-hujan', '<p>Musim hujan membawa kelembaban tinggi yang menjadi lingkungan ideal bagi berkembangnya berbagai kuman penyakit...</p><p>Berikut adalah tips menjaga kesehatan selama musim hujan:</p><ul><li>Konsumsi vitamin C secara rutin</li><li>Jaga kebersihan tangan</li><li>Hindari genangan air</li><li>Perbanyak konsumsi air putih</li><li>Istirahat yang cukup</li></ul>', 'Tips praktis menjaga kesehatan saat musim hujan agar terhindar dari penyakit.', 'Umum', 1, 'published', NOW()),
('Kenali Gejala Diabetes Sejak Dini', 'kenali-gejala-diabetes-sejak-dini', '<p>Diabetes mellitus adalah penyakit metabolik yang ditandai dengan kadar gula darah tinggi...</p><p>Gejala awal diabetes yang perlu diwaspadai:</p><ul><li>Sering buang air kecil</li><li>Rasa haus berlebihan</li><li>Berat badan turun drastis</li><li>Luka sulit sembuh</li><li>Penglihatan kabur</li></ul>', 'Kenali tanda-tanda diabetes sejak dini agar dapat ditangani lebih cepat.', 'Penyakit Dalam', 1, 'published', NOW()),
('Panduan MPASI untuk Bayi 6 Bulan', 'panduan-mpasi-bayi-6-bulan', '<p>Makanan Pendamping ASI (MPASI) merupakan makanan tambahan yang diberikan pada bayi mulai usia 6 bulan...</p>', 'Panduan lengkap pemberian MPASI yang tepat untuk tumbuh kembang optimal bayi.', 'Anak', 1, 'published', NOW());

-- Testimonials
INSERT INTO testimonials (user_id, name, message, rating, is_approved) VALUES
(2, 'Budi Santoso', 'Pelayanan sangat ramah dan profesional. Dokternya sabar menjelaskan kondisi kesehatan saya. Antrian juga teratur dan tidak terlalu lama.', 5, 1),
(3, 'Siti Rahma', 'Sangat puas dengan fasilitas klinik ini. Bersih, modern, dan dokternya kompeten. Pendaftaran online sangat memudahkan.', 5, 1),
(NULL, 'Ahmad Fauzi', 'Klinik terbaik di kota ini! Anak saya selalu ditangani dengan baik oleh dr. Maya. Recommended!', 5, 1),
(NULL, 'Dewi Lestari', 'Proses antrian digital sangat inovatif. Saya bisa tahu nomor antrian tanpa harus menunggu lama di klinik.', 4, 1);
