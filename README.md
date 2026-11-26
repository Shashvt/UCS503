# UCS503 – Software Engineering (Project)
## Collaborative Study Platform (C-S-P)

**Group: 5, BE Third Year, Computer Science and Engineering**  
**Thapar Institute of Engineering and Technology, Patiala**  
**Submitted to:** Dr. Nisha Thakur  
**Evaluation:** End-Semester Evaluation (November 2026)  

### Team Members
- **1024170430** — Anirudh Sharma
- **1024170449** — Shashvt Sharma
- **1024170441** — Lavish

---

## Repository Structure (UCS503 Official Template)

```
UCS503/
├── .github/workflows/          # CI/CD pipelines (MkDocs automated deployment)
├── assets/                     # Institutional branding, styles, and UML diagrams
│   ├── figures/                # Complete set of UML and architectural diagrams
│   ├── icons/                  # Web and social icons
│   └── stylesheets/            # Custom styling
├── code/                       # Complete implementation source code
│   ├── Backend/                # Go (Gin, GORM, Bcrypt, JWT, S3 SDK)
│   ├── Frontend/               # React 18 SPA (TypeScript, Tailwind CSS, Axios)
│   ├── docker-compose.yml      # Multi-container local orchestration
│   ├── render.yaml             # Render cloud deployment blueprint
│   └── Makefile                # Build and execution targets
├── docs/                       # MkDocs documentation site
│   ├── assets -> ../assets     # Symlink to assets
│   ├── journals -> ../journals # Symlink to student journals
│   └── index.md                # Documentation homepage
├── journals/                   # Weekly software engineering journals
│   ├── 1024170430-anirudh/     # Anirudh Sharma's weekly journal entries
│   ├── 1024170449-shashvt/     # Shashvt Sharma's weekly journal entries
│   └── 1024170441-lavish/      # Lavish's weekly journal entries
├── project-proposal/           # Project proposal submission
│   ├── main.tex
│   └── main.pdf
├── project-report-prototype-stage/ # Mid-semester prototype report
│   ├── main.tex
│   └── main.pdf
├── project-report-final/       # End-semester comprehensive report
│   ├── main.tex                # Publication-grade LaTeX source
│   ├── End_Semester_Project_Report.docx # Formatted Word report
│   ├── End_Semester_Project_Report.md   # Synchronized Markdown report
│   └── figures/                # Complete 14 high-resolution diagrams
├── Makefile                    # Root automation makefile
├── mkdocs.yml                  # MkDocs configuration
└── pyproject.toml              # Project metadata & documentation dependencies
```

---

## Live Deployments

- **Frontend Client (Vercel)**: [https://collaborative-study-platform-origin-mauve.vercel.app](https://collaborative-study-platform-origin-mauve.vercel.app)
- **Backend API Gateway (Render)**: [https://csp-backend-toqt.onrender.com](https://csp-backend-toqt.onrender.com)
- **Database**: PostgreSQL 16 on Neon Serverless (`ap-southeast-2`)
- **Cloud Storage**: AWS S3 (`csp-vault-storage-2026`) with SHA-256 deduplication
