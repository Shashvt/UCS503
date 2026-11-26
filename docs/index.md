![Tiet Logo](assets/tiet-logo.svg){ .tiet-logo }

**UCS503: Software Engineering (Project)**  
**TIET Patiala — End-Semester Project Documentation**

# Collaborative Study Platform (C-S-P)

**Team Group 5 (BE Third Year, CSE)**:
- **1024170430** — Anirudh Sharma
- **1024170449** — Shashvt Sharma
- **1024170441** — Lavish

**Supervised by**: Dr. Nisha Thakur

---

## Project Overview

The **Collaborative Study Platform (C-S-P)** is a web-based academic resource-sharing and collaborative learning portal designed to solve content fragmentation across university campuses. Resources are systematically organized by:
- Academic Department/Stream (COE, CAG, ENC)
- Academic Year (Years 1 to 4)
- Course / Subject Code (e.g., CS201, CS301)
- Category (Lecture Notes, Textbooks, Previous Year Questions, Assignments)

---

## System Architecture

- **Frontend**: React 18 Single Page Application (TypeScript, Tailwind CSS) deployed on Vercel.
- **Backend**: High-performance Go RESTful API built with Gin and GORM, deployed on Render.
- **Database**: PostgreSQL 16 on Neon Serverless.
- **Cloud Vault**: Amazon Web Services (AWS) S3 bucket `csp-vault-storage-2026` in region `ap-southeast-2` with SHA-256 deduplication.
- **Virtual Lectures**: Integrated Google Meet redirection.

---

## Quick Navigation

- [Project Proposal (main.pdf)](../project-proposal/main.pdf)
- [Prototype Stage Report (main.pdf)](../project-report-prototype-stage/main.pdf)
- [Final End-Semester Report (main.tex)](../project-report-final/main.tex)
- [Team Journals](../journals/)
  - [Shashvt Sharma (1024170449)](../journals/1024170449-shashvt/)
  - [Anirudh Sharma (1024170430)](../journals/1024170430-anirudh/)
  - [Lavish (1024170441)](../journals/1024170441-lavish/)
- [Source Code](../code/)

---

## Live Deployments

- **Frontend Application**: [https://collaborative-study-platform-origin-mauve.vercel.app](https://collaborative-study-platform-origin-mauve.vercel.app)
- **Backend API Gateway**: [https://csp-backend-toqt.onrender.com](https://csp-backend-toqt.onrender.com)
