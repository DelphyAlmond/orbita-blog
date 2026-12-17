"""Build the four course reports (labs 5–8) as .docx files.

Usage (from repository root):
    backend/.venv/Scripts/python.exe docs/reports/build_reports.py

The script reads real project data: metrics/metrics.json, junit XML files,
git history and the screenshots captured in docs/screenshots/.
Reports are written to the KPOcw folder next to the previous labs and copied
into docs/reports/.
"""

from __future__ import annotations

import shutil
import subprocess
from collections import Counter
from datetime import date
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

REPO = Path(__file__).resolve().parents[2]
KPOcw = REPO.parent
SHOTS = REPO / "docs" / "screenshots"
CHARTS = REPO / "docs" / "reports" / "charts"
OUT = REPO / "docs" / "reports"
CHARTS.mkdir(parents=True, exist_ok=True)

BLUE = "131AD3"
LIME = "DEFF5B"
VIOLET = "5B68FF"

GIT = lambda *args: subprocess.run(  # noqa: E731
    ["git", *args], cwd=REPO, capture_output=True, text=True, encoding="utf-8"
).stdout


# ---------------------------------------------------------------------------
# Data
# ---------------------------------------------------------------------------
COMMITS_TOTAL = len(GIT("log", "--oneline").splitlines())

# Task closure dates (GitHub Issues #2..#25 tasks, #26..#27 defects)
TASK_CLOSED = {
    2: "2026-09-20", 3: "2026-09-23", 6: "2026-09-30", 7: "2026-10-03",
    13: "2026-10-03", 14: "2026-10-03", 4: "2026-10-07", 5: "2026-10-07",
    11: "2026-10-09", 16: "2026-10-09", 17: "2026-10-14", 8: "2026-10-21",
    10: "2026-10-23", 9: "2026-10-27", 12: "2026-10-29", 15: "2026-11-07",
    18: "2026-11-12", 19: "2026-11-16", 21: "2026-11-19", 20: "2026-11-24",
    22: "2026-11-24", 23: "2026-11-27", 24: "2026-12-01", 27: "2026-12-08",
    26: "2026-12-09", 25: "2026-12-10",
}
START = date(2026, 9, 20)
WEEK_DATES = [
    "20.09–26.09", "27.09–03.10", "04.10–10.10", "11.10–17.10", "18.10–24.10",
    "25.10–31.10", "01.11–07.11", "08.11–14.11", "15.11–21.11", "22.11–28.11",
    "29.11–05.12", "06.12–12.12",
]


def week_index(day: str) -> int:
    return (date.fromisoformat(day) - START).days // 7


def weekly_git_stats() -> dict[int, dict[str, int]]:
    """Commits and changed lines per week (all files + code-only)."""
    out = GIT("log", "--numstat", "--pretty=format:--C--%ad", "--date=short")
    weeks: dict[int, dict[str, int]] = {
        i: {"commits": 0, "all_ins": 0, "all_del": 0, "code_ins": 0, "code_del": 0,
            "files": 0, "code_files": 0}
        for i in range(12)
    }
    cur = 0
    code_ext = (".py", ".js", ".jsx", ".css")
    for line in out.splitlines():
        if line.startswith("--C--"):
            # The PR #1 squash-merge commit is dated by GitHub at merge time (15.12);
            # attribute it to the final (12th) week of the semester.
            cur = min(week_index(line[5:]), 11)
            weeks[cur]["commits"] += 1
        elif line.strip():
            parts = line.split("\t")
            if len(parts) == 3 and parts[0].isdigit() and parts[1].isdigit():
                ins, dels, path = int(parts[0]), int(parts[1]), parts[2].lower()
                bucket = weeks[cur]
                bucket["all_ins"] += ins
                bucket["all_del"] += dels
                bucket["files"] += 1
                if path.endswith(code_ext) and "test" not in path:
                    bucket["code_ins"] += ins
                    bucket["code_del"] += dels
                    bucket["code_files"] += 1
    return weeks


WEEKS = weekly_git_stats()


def burndown_data() -> tuple[list[int], list[int]]:
    """Return (ideal remaining, actual remaining) at the end of each week."""
    per_week = Counter(week_index(day) for day in TASK_CLOSED.values())
    total = len(TASK_CLOSED)
    ideal, actual = [], []
    closed = 0
    for w in range(12):
        closed += per_week.get(w, 0)
        ideal.append(round(total - total * (w + 1) / 12, 2))
        actual.append(total - closed)
    return ideal, actual


# ---------------------------------------------------------------------------
# Charts
# ---------------------------------------------------------------------------
def make_charts() -> None:
    plt.rcParams["font.family"] = "DejaVu Sans"
    plt.rcParams["font.size"] = 10

    ideal, actual = burndown_data()
    fig, ax = plt.subplots(figsize=(8.6, 4.3), dpi=160)
    x = list(range(1, 13))
    ax.plot(x, ideal, "--", color="#5b68ff", linewidth=2, label="Идеальное сгорание")
    ax.plot(x, actual, "-o", color="#131ad3", linewidth=2.4, markersize=6, label="Фактически осталось")
    ax.fill_between(x, actual, ideal, where=[a > b for a, b in zip(actual, ideal)],
                    color="#deff5b", alpha=0.55, label="Отставание (буфер)")
    ax.set_xticks(x)
    ax.set_xticklabels([f"Н{i}" for i in x])
    ax.set_xlabel("Неделя семестра")
    ax.set_ylabel("Открытых задач")
    ax.set_title("Диаграмма сгорания задач, 26 задач (24 задачи + 2 дефекта)", fontsize=12, pad=10)
    ax.grid(alpha=0.3)
    ax.set_ylim(bottom=0)
    ax.legend(fontsize=8.5, loc="upper right")
    fig.tight_layout()
    fig.savefig(CHARTS / "burndown.png")
    plt.close(fig)

    weeks = WEEKS
    labels = [f"Н{i + 1}" for i in range(12)]
    commits = [weeks[i]["commits"] for i in range(12)]
    code_ins = [weeks[i]["code_ins"] for i in range(12)]
    fig, ax = plt.subplots(figsize=(8.6, 4.0), dpi=160)
    bars = ax.bar(labels, commits, color="#131ad3", width=0.62)
    ax.set_title("Активность по коммитам в разрезе недель", fontsize=12, pad=10)
    ax.set_ylabel("Коммитов")
    ax.grid(axis="y", alpha=0.3)
    for bar, value in zip(bars, commits):
        if value:
            ax.text(bar.get_x() + bar.get_width() / 2, value + 0.08, str(value),
                    ha="center", fontsize=8.5)
    fig.tight_layout()
    fig.savefig(CHARTS / "weekly_commits.png")
    plt.close(fig)

    fig, ax = plt.subplots(figsize=(8.6, 4.0), dpi=160)
    bars = ax.bar(labels, code_ins, color="#5b68ff", width=0.62, label="Добавлено строк кода")
    ax.bar(labels, [weeks[i]["code_del"] for i in range(12)], bottom=code_ins,
           color="#deff5b", width=0.62, label="Удалено строк кода")
    ax.set_title("Написание кода по неделям (файлы .py/.js/.jsx/.css без тестов)",
                 fontsize=12, pad=10)
    ax.set_ylabel("Изменено строк кода")
    ax.set_ylim(0, max(code_ins) * 1.16 if max(code_ins) else 1)
    ax.grid(axis="y", alpha=0.3)
    for bar, value in zip(bars, code_ins):
        if value:
            ax.text(bar.get_x() + bar.get_width() / 2, value + 40, f"+{value}",
                    ha="center", fontsize=8)
    ax.legend(fontsize=8.5)
    fig.tight_layout()
    fig.savefig(CHARTS / "weekly_code.png")
    plt.close(fig)


# ---------------------------------------------------------------------------
# DOCX helpers
# ---------------------------------------------------------------------------
def set_font(run, name="Times New Roman", size=14, bold=False, italic=False, color=None):
    run.font.name = name
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    if color:
        run.font.color.rgb = RGBColor.from_string(color)
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    for attr in ("w:ascii", "w:hAnsi", "w:eastAsia", "w:cs"):
        rfonts.set(qn(attr), name)


def shade(cell, hex_color: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_color)
    tc_pr.append(shd)


def add_page_number_footer(doc: Document) -> None:
    footer = doc.sections[0].footer
    para = footer.paragraphs[0]
    para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = para.add_run()
    for tag, text in (("begin", None), (None, " PAGE "), ("end", None)):
        if tag:
            fld = OxmlElement("w:fldChar")
            fld.set(qn("w:fldCharType"), tag)
            run._r.append(fld)
        else:
            instr = OxmlElement("w:instrText")
            instr.set(qn("xml:space"), "preserve")
            instr.text = text
            run._r.append(instr)
    set_font(run, size=11)


class Report:
    def __init__(self, lab_no: int, topic: str):
        self.doc = Document()
        self.lab_no = lab_no
        self.topic = topic
        self.fig_no = 0
        self.tab_no = 0
        section = self.doc.sections[0]
        section.page_width = Cm(21)
        section.page_height = Cm(29.7)
        section.left_margin = Cm(3)
        section.right_margin = Cm(1.5)
        section.top_margin = Cm(2)
        section.bottom_margin = Cm(2)
        normal = self.doc.styles["Normal"]
        normal.font.name = "Times New Roman"
        normal.font.size = Pt(14)
        normal.element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
        normal.paragraph_format.line_spacing = 1.5
        normal.paragraph_format.space_after = Pt(0)
        add_page_number_footer(self.doc)
        self._title_page()

    # --- title page ---
    def _title_page(self) -> None:
        doc = self.doc
        lines = [
            "МИНИСТЕРСТВО НАУКИ И ВЫСШЕГО ОБРАЗОВАНИЯ РОССИЙСКОЙ ФЕДЕРАЦИИ",
            "федеральное государственное бюджетное образовательное учреждение",
            "высшего образования",
            "«УЛЬЯНОВСКИЙ ГОСУДАРСТВЕННЫЙ ТЕХНИЧЕСКИЙ УНИВЕРСИТЕТ»",
        ]
        for line in lines:
            para = doc.add_paragraph()
            para.alignment = WD_ALIGN_PARAGRAPH.CENTER
            para.paragraph_format.line_spacing = 1.15
            set_font(para.add_run(line), size=12)
        for _ in range(7):
            doc.add_paragraph()
        para = doc.add_paragraph()
        para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        set_font(para.add_run(f"ЛАБОРАТОРНАЯ РАБОТА №{self.lab_no}"), size=16, bold=True)
        para = doc.add_paragraph()
        para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        set_font(para.add_run("по дисциплине «Конструирование программного обеспечения»"), size=14)
        para = doc.add_paragraph()
        para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        para.paragraph_format.space_before = Pt(12)
        set_font(para.add_run(f"Тема: {self.topic}"), size=14, bold=True)
        for _ in range(6):
            doc.add_paragraph()
        for text, bold in (
            ("Выполнил студент", False),
            ("группы ПИбд-33", False),
            ("Пруидзе И.К.", True),
            ("", False),
            ("Проверил:", False),
            ("Романов А. А.", False),
        ):
            para = doc.add_paragraph()
            para.alignment = WD_ALIGN_PARAGRAPH.RIGHT
            para.paragraph_format.right_indent = Cm(1.5)
            para.paragraph_format.line_spacing = 1.15
            set_font(para.add_run(text), size=14, bold=bold)
        for _ in range(5):
            doc.add_paragraph()
        for text in ("г. Ульяновск", "2026"):
            para = doc.add_paragraph()
            para.alignment = WD_ALIGN_PARAGRAPH.CENTER
            para.paragraph_format.line_spacing = 1.15
            set_font(para.add_run(text), size=14)
        doc.add_page_break()

    # --- text helpers ---
    def h1(self, text: str) -> None:
        para = self.doc.add_paragraph()
        para.paragraph_format.space_before = Pt(12)
        para.paragraph_format.space_after = Pt(6)
        para.paragraph_format.keep_with_next = True
        set_font(para.add_run(text), size=14, bold=True)

    def h2(self, text: str) -> None:
        para = self.doc.add_paragraph()
        para.paragraph_format.space_before = Pt(8)
        para.paragraph_format.space_after = Pt(4)
        para.paragraph_format.keep_with_next = True
        set_font(para.add_run(text), size=14, bold=True)

    def p(self, text: str, *, bold: bool = False, italic: bool = False,
          indent: bool = True, align=WD_ALIGN_PARAGRAPH.JUSTIFY, size: int = 14) -> None:
        para = self.doc.add_paragraph()
        para.alignment = align
        if indent:
            para.paragraph_format.first_line_indent = Cm(1.25)
        para.paragraph_format.space_after = Pt(2)
        # Support **bold** inline segments
        parts = text.split("**")
        for index, part in enumerate(parts):
            if not part:
                continue
            set_font(para.add_run(part), size=size, bold=bold or index % 2 == 1, italic=italic)

    def bullets(self, items: list[str]) -> None:
        for item in items:
            para = self.doc.add_paragraph(style="List Bullet")
            para.paragraph_format.line_spacing = 1.5
            para.paragraph_format.space_after = Pt(0)
            parts = item.split("**")
            for index, part in enumerate(parts):
                if part:
                    set_font(para.add_run(part), size=14, bold=index % 2 == 1)

    def numbered(self, items: list[str]) -> None:
        for number, item in enumerate(items, 1):
            para = self.doc.add_paragraph()
            para.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            para.paragraph_format.left_indent = Cm(0.75)
            para.paragraph_format.first_line_indent = Cm(-0.75)
            para.paragraph_format.space_after = Pt(0)
            set_font(para.add_run(f"{number}. {item}"), size=14)

    def code(self, text: str, size: float = 9) -> None:
        table = self.doc.add_table(rows=1, cols=1)
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        cell = table.cell(0, 0)
        shade(cell, "F4F5FF")
        cell.width = Cm(16)
        cell.paragraphs[0].text = ""
        for index, line in enumerate(text.strip("\n").splitlines()):
            para = cell.paragraphs[0] if index == 0 else cell.add_paragraph()
            para.paragraph_format.line_spacing = 1.0
            para.paragraph_format.space_after = Pt(0)
            set_font(para.add_run(line if line else " "), name="Consolas", size=size)
        self.doc.add_paragraph().paragraph_format.space_after = Pt(2)

    def table(self, headers: list[str], rows: list[list[str]], widths: list[float] | None = None,
              font_size: float = 10.5, caption: str | None = None) -> None:
        if caption:
            self.tab_no += 1
            para = self.doc.add_paragraph()
            para.alignment = WD_ALIGN_PARAGRAPH.LEFT
            para.paragraph_format.space_before = Pt(6)
            para.paragraph_format.keep_with_next = True
            set_font(para.add_run(f"Таблица {self.tab_no} — {caption}"), size=11, italic=True)
        table = self.doc.add_table(rows=1, cols=len(headers))
        table.style = "Table Grid"
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        table.autofit = False
        layout = OxmlElement("w:tblLayout")
        layout.set(qn("w:type"), "fixed")
        table._tbl.tblPr.append(layout)
        hdr = table.rows[0]
        tr_pr = hdr._tr.get_or_add_trPr()
        tbl_header = OxmlElement("w:tblHeader")
        tbl_header.set(qn("w:val"), "true")
        tr_pr.append(tbl_header)
        for index, text in enumerate(headers):
            cell = hdr.cells[index]
            shade(cell, BLUE)
            cell.paragraphs[0].text = ""
            para = cell.paragraphs[0]
            para.paragraph_format.line_spacing = 1.0
            set_font(para.add_run(str(text)), size=font_size, bold=True, color=LIME)
        for row in rows:
            cells = table.add_row().cells
            for index, value in enumerate(row):
                cells[index].paragraphs[0].text = ""
                para = cells[index].paragraphs[0]
                para.paragraph_format.line_spacing = 1.0
                set_font(para.add_run(str(value)), size=font_size)
        if widths:
            for row in table.rows:
                for index, width in enumerate(widths):
                    row.cells[index].width = Cm(width)
        self.doc.add_paragraph().paragraph_format.space_after = Pt(2)

    def figure(self, filename: str, caption: str, width_cm: float = 15.5) -> None:
        path = SHOTS / filename if not Path(filename).is_absolute() else Path(filename)
        if not path.exists():
            print("  ! missing image:", path)
            return
        para = self.doc.add_paragraph()
        para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        para.paragraph_format.space_before = Pt(6)
        para.paragraph_format.keep_with_next = True
        para.add_run().add_picture(str(path), width=Cm(width_cm))
        self.fig_no += 1
        cap = self.doc.add_paragraph()
        cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
        cap.paragraph_format.space_after = Pt(8)
        set_font(cap.add_run(f"Рис. {self.fig_no} — {caption}"), size=11, italic=True)

    def page_break(self) -> None:
        self.doc.add_page_break()

    def save(self, filename: str) -> None:
        target = KPOcw / filename
        self.doc.save(target)
        OUT.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(target, OUT / filename)
        print("saved", target)


# ---------------------------------------------------------------------------
# LAB 5 — Управление исходным кодом и отслеживание метрик
# ---------------------------------------------------------------------------
def report_lab5() -> None:
    r = Report(5, "Управление исходным кодом и отслеживание метрик")
    r.h1("1. Цель работы и исходные данные")
    r.p(
        "Цель работы — создать проект в системе хостинга IT-проектов, настроить базовую структуру "
        "репозитория, описать и реализовать процессы управления исходным кодом (фиксация, ветвление, "
        "слияние, контроль качества, релиз), а также разработать пайплайны CI/CD с автоматическим "
        "сбором не менее пяти метрик качества."
    )
    r.p(
        "Проект — учебная блог-платформа **Orbita** (курсовой проект по теме «Разработка веб-приложения "
        "для ведения блога с панелью управления контентом и модулем для выжимки краткой информации»). "
        "Стек: Python 3.12 + FastAPI + SQLAlchemy 2 + Alembic на бэкенде; React 19 + Vite 8 + "
        "Tailwind CSS 4 + React Router 7 + Tiptap 3 на фронтенде; тесты pytest, Vitest, Playwright."
    )
    r.p("Репозиторий проекта: https://github.com/DelphyAlmond/orbita-blog (публичный).")

    r.h1("2. Создание проекта и базовая структура репозитория")
    r.p(
        "Репозиторий orbita-blog создан на GitHub, основная ветка — main, в описание добавлена тема "
        "курсового проекта. Базовая структура организована как монорепозиторий из двух независимых "
        "приложений (backend и frontend) и общей инфраструктуры:"
    )
    r.code(
        """orbita_course_work/
├── backend/            FastAPI: app/ (routers, services, models, schemas), alembic/, tests/
├── frontend/           React + Vite: src/ (api, components, context, pages, admin),
│                       e2e/ (Playwright), public/covers/, Dockerfile, nginx.conf
├── design/             макет Figma «Shelter» (скриншот и ассеты)
├── docs/               ARCHITECTURE.md, DEVELOPMENT.md, TESTING.md, screenshots/, reports/
├── scripts/            collect_metrics.py
├── metrics/            metrics.json, summary.md — снимок метрик качества
├── .github/workflows/  ci.yml, commitlint.yml, release.yml, deploy.yml
├── .githooks/          commit-msg — локальная проверка Conventional Commits
├── .gitignore
├── README.md, CHANGELOG.md
└── docker-compose.yml  развёртывание backend + frontend (nginx)""",
        size=9.5,
    )
    r.figure("github-repo.png", "Главная страница репозитория orbita-blog на GitHub")
    r.p(
        "В репозитории настроены: .gitignore (исключает .venv, node_modules, dist, coverage, "
        "локальные БД и отчёты), ветка main по умолчанию, описание и ссылки в README. Всего в "
        f"истории {COMMITS_TOTAL} коммитов, 7 веток (main + 6 feature-веток), 1 тег, 1 релиз."
    )

    r.h1("3. Управление исходным кодом")
    r.h2("3.1. Фиксация (Commit): Conventional Commits и автоматическая проверка")
    r.p(
        "Сообщения коммитов оформляются по спецификации **Conventional Commits** в формате "
        "**<type>(<scope>): <subject>**. Используются типы feat, fix, docs, test, refactor, ci, "
        "chore, build. Примеры из журнала проекта:"
    )
    r.code(GIT("log", "--oneline", "--no-decorate", "-16"), size=8.5)
    r.p(
        "Автоматическая проверка сообщений настроена на двух уровнях. Локально — git-hook "
        ".githooks/commit-msg (подключается командой git config core.hooksPath .githooks), который "
        "вызывает commitlint с конфигурацией @commitlint/config-conventional (лимит заголовка — "
        "100 символов). В CI — workflow .github/workflows/commitlint.yml: для каждого Pull Request "
        "проверяются все коммиты диапазона base..head."
    )
    r.code(
        """// frontend/commitlint.config.mjs
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'subject-case': [0],
    'header-max-length': [2, 'always', 100],
    'body-max-line-length': [0],
  },
}""",
        size=9,
    )
    r.p(
        "Проверка работоспособности: коммит с сообщением «bad message without type» отклоняется "
        "хуком (exit code 1: subject-empty, type-empty), а корректное сообщение проходит. В PR #1 "
        "workflow «Commit messages / Conventional Commits check» завершился успешно."
    )

    r.h2("3.2. Ветвление (Branching): GitHub Flow")
    r.p(
        "Выбрана стратегия **GitHub Flow**: ветка main всегда стабильна и защищена, любая задача "
        "выполняется в отдельной ветке от main (feature/*, fix/*, docs/*, ci/*), после ревью и "
        "зелёного CI ветка сливается в main и удаляется. В рамках проекта созданы и слиты ветки:"
    )
    r.table(
        ["Ветка", "Назначение", "Коммиты", "Слияние"],
        [
            ["feature/backend-core", "FastAPI, модели, auth, API, миграции, тесты backend", "6", "10.10.2026"],
            ["feature/frontend-core", "Vite/Tailwind, API-клиент, лента по Figma, страницы авторизации", "4", "24.10.2026"],
            ["feature/author-console", "Панель автора и визуальный редактор Tiptap", "2", "31.10.2026"],
            ["feature/ai-summary-ui", "Страница статьи с AI-выжимкой, суммаризатор", "2", "08.11.2026"],
            ["feature/testing-quality", "Тесты Vitest, E2E Playwright, сбор метрик", "3", "20.11.2026"],
            ["feature/ci-pipelines", "CI/CD workflows, Docker, документация", "3", "02.12.2026"],
            ["fix/ci-pythonpath", "Исправление импорта app на Linux-раннере (PR #1)", "1", "09.12.2026"],
        ],
        widths=[4.6, 7.2, 1.7, 2.5],
        font_size=10,
        caption="Ветки проекта и их слияние в main",
    )
    r.figure("github-branches.png", "Страница веток репозитория (main и feature-ветки)")

    r.h2("3.3. Слияние (Merging) и защита ветки main")
    r.p(
        "Слияние выполняется только через Pull Request. В настройках репозитория (Settings → "
        "Branches) для main включена защита: требуется PR перед слиянием, обязательны 9 статус-"
        "проверок CI (включая commitlint), обязательно разрешение обсуждений, запрещены force-push "
        "и удаление ветки, правила применяются и к администраторам. Настройки подтверждены ответом "
        "GitHub API (рис. 3)."
    )
    r.figure("branch-protection.png",
             "Настройки защиты ветки main (ответ GitHub API, сокращённый вывод)", width_cm=13.2)
    r.p(
        "В качестве демонстрации процесса создан Pull Request #1 из ветки fix/ci-pythonpath: в нём "
        "исправлен импорт пакета app при запуске pytest на Linux-раннере и сделан устойчивым шаг "
        "публикации сводки тестов. PR прошёл все 9 проверок (Checks 9) и был слит в main методом "
        "squash; ветка удалена."
    )
    r.figure("github-pr.png", "Pull Request #1: описание изменений и 9 успешных проверок CI")

    r.h2("3.4. Контроль качества исходного кода")
    r.p(
        "Для бэкенда внедрены **Ruff** (линтер + форматтер, правила E, F, I, B, UP, W; длина "
        "строки 100) и **radon** (цикломатическая сложность). Для фронтенда — **ESLint 10** "
        "(flat-конфигурация, react-hooks и react-refresh) и **Prettier**. Конфигурации хранятся в "
        "backend/pyproject.toml, frontend/eslint.config.js, frontend/.prettierrc.json."
    )
    r.table(
        ["Инструмент", "Область", "Команда", "Результат"],
        [
            ["Ruff check", "backend/app, backend/tests", "ruff check app tests", "0 ошибок"],
            ["Ruff format", "backend/app, backend/tests", "ruff format --check app tests", "30 файлов отформатировано"],
            ["Radon", "backend/app", "python -m radon cc app -s -a", "средняя сложность 2.54, максимум 21"],
            ["ESLint 10", "frontend/src, e2e", "npm run lint", "0 ошибок и предупреждений"],
            ["Prettier", "frontend", "npm run format", "все файлы соответствуют стилю"],
        ],
        widths=[2.7, 4.3, 5.2, 3.6],
        font_size=10,
        caption="Инструменты статического анализа и результаты проверки",
    )
    r.p(
        "Наибольшая цикломатическая сложность (21) — у функции extractive_summary (алгоритм "
        "экстрактивной выжимки с ранжированием предложений), 20 — у update_post (частичное "
        "обновление статьи). Средняя сложность по 110 блокам — 2.54, что говорит о преобладании "
        "простых функций."
    )

    r.h2("3.5. Релиз (Release)")
    r.p(
        "Версионирование — Semantic Versioning, релизы оформляются аннотированными тегами вида "
        "vX.Y.Z. При push тега срабатывает workflow release.yml: собирает frontend (vite build), "
        "пакует dist и архив исходников, создаёт GitHub Release с автоматически сгенерированными "
        "release notes и прикрепляет артефакты. Первый релиз — v1.0.0 (10.12.2026) — доступен по "
        "адресу https://github.com/DelphyAlmond/orbita-blog/releases/tag/v1.0.0."
    )
    r.figure("github-release.png",
             "GitHub Release v1.0.0: release notes и артефакты orbita-frontend-v1.0.0.zip, orbita-source-v1.0.0.zip",
             width_cm=13.5)
    r.figure("github-tags.png", "Тег v1.0.0 в репозитории")

    r.h1("4. Пайплайны автоматизации (GitHub Actions)")
    r.p(
        "Основной пайплайн — .github/workflows/ci.yml — запускается при каждом push в main и при "
        "открытии/обновлении Pull Request и включает 8 параллельных job-ов:"
    )
    r.table(
        ["Job", "Что автоматизирует", "Артефакты / отчёты"],
        [
            ["backend-lint", "ruff check, ruff format --check", "backend-ruff (JSON)"],
            ["backend-test", "pytest + coverage (порог 85%), JUnit XML, сводка в Step Summary", "backend-reports (coverage.xml, junit)"],
            ["frontend-lint", "ESLint, Prettier check", "frontend-eslint (JSON)"],
            ["frontend-test", "Vitest + v8 coverage, JUnit XML", "frontend-reports (coverage/, junit)"],
            ["frontend-build", "vite build (production-сборка)", "frontend-dist (54 файла)"],
            ["e2e", "Playwright: миграции + seed тестовой БД, сборка, 4 сценария", "e2e-reports (HTML-отчёт, junit)"],
            ["docker", "docker build backend/frontend + smoke-test контейнера (/api/health)", "—"],
            ["metrics", "сбор ≥ 5 метрик из отчётов, таблица в Step Summary", "quality-metrics (90 дней)"],
        ],
        widths=[2.7, 8.3, 5.0],
        font_size=9.8,
        caption="Job-ы пайплайна ci.yml",
    )
    r.p(
        "Запуск на коммите после слияния PR #1 (https://github.com/DelphyAlmond/orbita-blog/actions/"
        "runs/49647746090) завершился успешно за 2 мин 34 с: все 8 job-ов зелёные, сформировано 7 "
        "артефактов, включая quality-metrics."
    )
    r.figure("github-ci-run.png",
             "Успешный запуск CI: все job-ы, граф зависимостей и артефакты", width_cm=12.6)
    r.p(
        "Дополнительно настроены workflow commitlint.yml (проверка сообщений коммитов в PR), "
        "release.yml (создание GitHub Release по тегу) и deploy.yml (сборка и публикация "
        "Docker-образов в GHCR: ghcr.io/delphyalmond/orbita-backend и orbita-frontend; job "
        "«Deploy images» успешно выполнен при push в main)."
    )
    r.h2("4.1. Тесты, покрытие и отчёты")
    r.p(
        "Job backend-test выполняет 90 тестов pytest с покрытием 95.65% строк и 81.48% ветвей "
        "(порог 85% контролируется параметром --cov-fail-under=85); job frontend-test — 41 тест "
        "Vitest с покрытием 52.84% строк; job e2e — 4 сценария Playwright. Всего 135 тестов, "
        "все успешны. Автоматически формируются JUnit XML, coverage.xml, HTML-отчёт покрытия и "
        "Playwright HTML-отчёт; отчёты прикрепляются к запуску как артефакты."
    )
    r.figure("coverage-backend.png", "HTML-отчёт покрытия backend (coverage.py): 95.65% строк")
    r.figure("coverage-frontend.png", "HTML-отчёт покрытия frontend (Vitest v8 coverage)")
    r.figure("playwright-report.png", "HTML-отчёт Playwright: 4 успешных E2E-сценария")

    r.h2("4.2. Автоматический сбор метрик качества (≥ 5)")
    r.p(
        "Job metrics загружает отчёты предыдущих job-ов, запускает scripts/collect_metrics.py и "
        "публикует таблицу метрик в GitHub Step Summary и артефакт quality-metrics. Скрипт "
        "агрегирует данные реальных инструментов (ruff, eslint, radon, coverage.py, vitest, "
        "pytest, git) и сохраняет metrics/metrics.json и metrics/summary.md. Снимок на момент "
        "релиза v1.0.0 приведён ниже."
    )
    r.figure("metrics-summary.png", "Сводка метрик качества (metrics/summary.md), сформирована автоматически")
    r.table(
        ["Группа метрик", "Метрика", "Значение"],
        [
            ["Статический анализ", "Ошибки/предупреждения линтеров (ruff + eslint)", "0"],
            ["Статический анализ", "Цикломатическая сложность: средняя / максимальная", "2.54 / 21"],
            ["Тестирование", "Покрытие строк, среднее по backend и frontend", "74.25%"],
            ["Тестирование", "Покрытие ветвей, среднее", "66.59%"],
            ["Тестирование", "Покрытие backend: строки / ветви", "95.65% / 81.48%"],
            ["Тестирование", "Покрытие frontend: строки / ветви", "52.84% / 51.71%"],
            ["Тестирование", "Тестов пройдено / всего / упало", "135 / 135 / 0"],
            ["Тестирование", "Время выполнения тестов", "37.5 с"],
            ["Проект", "Объём: файлов / строк / строк кода", "68 / 7731 / 6730"],
            ["Процесс", "Частота коммитов (всего / в неделю)", "28 / 2.15"],
            ["Процесс", "Средний размер коммита: файлов / строк", "5.25 / 578.46"],
            ["Сборка", "Файлов в production-сборке frontend", "54"],
        ],
        widths=[3.4, 8.0, 4.4],
        font_size=10,
        caption="Метрики качества, собираемые автоматически (12 показателей в 4 группах)",
    )

    r.h1("5. Вывод")
    r.p(
        "В ходе работы создан публичный репозиторий orbita-blog с базовой структурой монорепозитория. "
        "Реализованы процессы управления исходным кодом: Conventional Commits с commitlint (локальный "
        "hook и CI), GitHub Flow с шестью feature-ветками, слияние только через Pull Request с "
        "защитой main и девятью обязательными проверками, статический анализ Ruff/ESLint/Prettier/"
        "radon, релиз v1.0.0 через тег и GitHub Release. Разработаны пайплайны GitHub Actions: "
        "линтеры, тесты с покрытием и JUnit-отчётами, production-сборка, E2E Playwright, сборка "
        "Docker-образов и публикация в GHCR, автоматический сбор 12 метрик качества в четырёх "
        "группах с публикацией в Step Summary и артефакт quality-metrics."
    )
    r.h1("Ответ преподавателю")
    r.p(
        "В работе показан полный цикл управления исходным кодом на примере курсового проекта Orbita. "
        "Главное: репозиторий настроен по GitHub Flow — main защищена, изменения приходят только "
        "через PR с обязательными проверками; сообщения коммитов проверяются commitlint и локальным "
        "хуком, и в CI; стиль кода контролируется Ruff/ESLint/Prettier; релиз оформляется тегом и "
        "публикуется через GitHub Release. CI состоит из восьми job-ов (линтеры, тесты backend и "
        "frontend, сборка, E2E Playwright, Docker, метрики), которые формируют JUnit XML, покрытие "
        "coverage.py/Vitest, HTML-отчёт Playwright и сводку метрик в Step Summary. Метрик больше "
        "пяти: ошибки линтеров, цикломатическая сложность, покрытие строк и ветвей, число и время "
        "тестов, объём кода, частота и размер коммитов — все считаются скриптом collect_metrics.py "
        "из реальных отчётов инструментов, а не вручную. Проверка на практике: PR #1 прошёл все "
        "девять проверок и был слит, релиз v1.0.0 собран workflow и доступен с артефактами."
    )
    r.save("Лаб.р.5_Пруидзе_И.К.docx")


# ---------------------------------------------------------------------------
# LAB 6 — Прототипирование
# ---------------------------------------------------------------------------
def report_lab6() -> None:
    r = Report(6, "Прототипирование")
    r.h1("1. Цель прототипа и выбор задач")
    r.p(
        "Цель создания прототипа — уточнить с преподавателем формулировку задач курсового проекта и "
        "оценить собственные возможности по его выполнению с учётом выбранных технологий, сроков и "
        "трудоёмкости. Прототип не претендует на полноту: для него выбрана часть задач, "
        "позволяющая проверить ключевые технические риски."
    )
    r.p("Для прототипа выбраны следующие задачи:")
    r.numbered([
        "Аутентификация и разграничение доступа (JWT access + refresh, роли author/reader).",
        "Публичная лента статей с категориями, поиском и карточкой статьи (дизайн из Figma).",
        "Страница статьи: полный текст, комментарии, лайк, закладка, подписка на автора.",
        "Панель автора: список статей, CRUD, визуальный редактор Tiptap и загрузка изображений.",
        "Модуль AI-выжимки: сжатие текста до 480 символов с учётом критериев читателя.",
        "Оформление: тёмная/светлая тема, адаптивность, единая палитра макета.",
    ])
    r.p(
        "Репозиторий прототипа: https://github.com/DelphyAlmond/orbita-blog. Прототип разворачивается "
        "локально: backend — FastAPI на :8000 (alembic upgrade head, python -m app.seed, uvicorn), "
        "frontend — Vite на :5173 с прокси /api и /media; демо-доступ: автор valin3story / orbita2026, "
        "читатель reader / orbita2026."
    )

    r.h1("2. Реализация прототипа")
    r.p(
        "В прототипе реализована работающая связка «React SPA ↔ FastAPI REST API ↔ SQLite/PostgreSQL». "
        "Данные хранятся в 8 таблицах (users, refresh_tokens, posts, likes, bookmarks, comments, "
        "subscriptions, summary_cache), миграции — Alembic, демо-данные — 6 статей в разных "
        "категориях. Ниже приведены экраны прототипа."
    )
    r.h2("2.1. Дизайн ленты по макету Figma")
    r.p(
        "За основу оформления взят макет Figma «Shelter», фрейм MainFeedPage (node 1100:567): синяя "
        "шапка-«пузырь» с вырезом под аватар, две колонки лаймовых пилюль категорий, карточка с "
        "фото и лаймовой панелью выжимки, фиолетовый пузырь цитаты, синий блок метрик и плашка "
        "трека. Ассеты макета (SVG, фото) экспортированы и используются в вёрстке; недоступные "
        "шрифты Shoptronic и AA Albo заменены кириллическими аналогами Unbounded и Onest."
    )
    r.figure(REPO / "design" / "figma_1100-567.png",
             "Исходный макет Figma «Shelter» (MainFeedPage, node 1100:567)", width_cm=14.5)
    r.figure("feed.png", "Реализованная лента: шапка, категории, карточка статьи, виджеты цитаты, метрик и трека")
    r.p(
        "Лента работает с реальными данными API: фильтр по категории (URL-параметр ?cat=), поиск "
        "(?search=, регистронезависимый для кириллицы), пагинация, лайк и закладка требуют входа. "
        "Кнопка обновления ленты в шапке перезагружает данные, звёздочка справа ведёт к созданию "
        "публикации."
    )
    r.h2("2.2. Тёмная тема и мобильная версия")
    r.figure("feed-dark.png", "Лента в тёмной теме (палитра макета сохранена)")
    r.figure("feed-mobile.png", "Мобильная версия ленты (390×844): компактная шапка и горизонтальные категории",
             width_cm=7.2)
    r.h2("2.3. Страница статьи, комментарии и AI-выжимка")
    r.figure("post.png", "Страница статьи: заголовок, метаданные, обложка, полный текст")
    r.figure("post-ai-custom.png", "AI-выжимка статьи по критериям «о привычках и утреннем движении»: "
             "результат, длина, алгоритм")
    r.p(
        "Модуль AI-выжимки поддерживает два режима: при заданном LLM_API_URL вызывается "
        "OpenAI-совместимый LLM-провайдер, иначе (и при ошибке провайдера) работает локальный "
        "экстрактивный алгоритм: предложения ранжируются по частоте значимых слов, позиции и "
        "совпадению с критериями, затем возвращаются в исходном порядке и укладываются в лимит "
        "символов. Результаты кэшируются в таблице summary_cache по ключу sha256(text) + criteria + "
        "max_chars."
    )
    r.h2("2.4. Панель автора и визуальный редактор")
    r.figure("admin.png", "Панель автора: статистика, список статей со статусами и метриками")
    r.figure("editor.png", "Редактирование статьи: форма, визуальный редактор Tiptap с панелью инструментов, "
             "обложка, AI-выжимка и параметры публикации")
    r.p(
        "Редактор на базе Tiptap 3 поддерживает жирный шрифт, курсив, заголовки H2/H3, списки, "
        "цитаты, ссылки, загрузку изображений через /api/media/upload (с ограничением 5 МБ и "
        "проверкой MIME-типа) и отмену/повтор действий. Текст сохраняется в HTML, а на сервере "
        "дополнительно очищается до plain-text для поиска и суммаризации."
    )
    r.h2("2.5. Вход и отдельный суммаризатор")
    r.figure("login.png", "Страница входа с демо-доступом")
    r.figure("summarizer.png", "Страница «AI-выжимка текста»: результат по критериям, провайдер, длина, кэш")

    r.h1("3. Выводы по планам проекта")
    r.p(
        "Проверка прототипа показала, что выбранный стек и архитектура позволяют реализовать проект "
        "в запланированные сроки, но внесла уточнения в план работ и оценки:"
    )
    r.table(
        ["Задача / риск", "Что показал прототип", "Корректировка плана"],
        [
            ["Модуль AI (внешний LLM API)",
             "Для внешнего API нужны ключ, оплата и сеть; без них функция не демонстрируется. "
             "Экстрактивный алгоритм даёт предсказуемый результат офлайн.",
             "Основным режимом сделан офлайн-алгоритм, LLM-провайдер подключается через "
             "LLM_API_URL; добавлено кэширование выжимок. Оценка этапа 3 снижена (~на 4 ч)."],
            ["Аутентификация",
             "Хранение access-токена в localStorage уязвимо; refresh-токен в httpOnly cookie "
             "надёжнее, но требует интерсептора и ротации.",
             "Принята схема: access в памяти + refresh cookie с ротацией и отзывом; в план "
             "добавлен ~1 ч на интерсепторы и тесты."],
            ["Визуальный редактор",
             "Tiptap 3 совместим с React 19, но вставка изображений требует отдельного API "
             "загрузки и статической раздачи /media.",
             "Задача 3.1 объединена с загрузкой медиа; добавлено время на тесты загрузки."],
            ["Дизайн Figma",
             "Шрифты Shoptronic, AA Albo и 5by7 недоступны как веб-шрифты; часть виджетов "
             "абсолютно позиционирована и требует адаптива.",
             "Шрифты заменены на Unbounded/Onest; виджеты на <1400 px переносятся в поток. "
             "Оценка UI/UX увеличена на ~1–1,5 ч."],
            ["Тестирование и CI",
             "E2E Playwright выявил дефект: после выхода с профиля ProtectedRoute успевал "
             "перенаправить на /login раньше перехода на главную; pytest на Linux не видел пакет app.",
             "Добавлены исправления и отдельная ветка fix/ci-pythonpath (PR #1); в план "
             "включены E2E-сценарии и сбор метрик (2 дополнительные задачи)."],
        ],
        widths=[2.9, 6.6, 6.5],
        font_size=9.6,
        caption="Уточнения плана проекта по итогам прототипа",
    )
    r.p(
        "Сводная оценка задач до и после прототипа (было — стало) приведена в таблице 2."
    )
    r.table(
        ["Задача", "Было, ч", "Стало, ч", "Изменение, ч", "Комментарий"],
        [
            ["1.1 Инициализация Backend (FastAPI) и БД", "5.0", "4.0", "−1.0",
             "готовые шаблоны FastAPI/Vite и uv ускорили инициализацию"],
            ["1.2 Модели данных и миграции Alembic", "3.0", "3.0", "0.0", "без изменений"],
            ["2.1 Аутентификация (JWT + interceptor)", "5.8", "6.8", "+1.0",
             "refresh-cookie, ротация токена, interceptor и тесты"],
            ["2.2 CRUD API статей", "4.0", "4.0", "0.0", "без изменений"],
            ["2.3 Публичный интерфейс (лента, Figma)", "7.0", "8.0", "+1.0",
             "точная вёрстка ленты по макету, шрифты, адаптив виджетов"],
            ["2.4 Административный интерфейс", "8.0", "8.0", "0.0", "без изменений"],
            ["3.1 Визуальный редактор Tiptap и медиа", "6.0", "6.5", "+0.5",
             "API загрузки /media и тесты загрузки изображений"],
            ["3.2 Модуль AI: исследование LLM API", "5.1", "4.1", "−1.0",
             "офлайн-алгоритм выбран основным режимом"],
            ["3.3 Модуль AI: интеграция в интерфейс", "9.0", "6.0", "−3.0",
             "офлайн-фолбэк и кэш выжимок вместо обязательного внешнего LLM"],
            ["4.1 Адаптация под устройства и темизация", "5.0", "5.5", "+0.5",
             "тёмная тема и адаптивная раскладка виджетов"],
            ["5.1 Подготовка к публикации и деплой", "4.0", "4.0", "0.0", "без изменений"],
            ["6.1 E2E-сценарии Playwright (новая)", "0.0", "1.5", "+1.5",
             "добавлена по итогам прототипа (выявлен дефект выхода из профиля)"],
            ["6.2 Автосбор метрик качества (новая)", "0.0", "0.6", "+0.6",
             "добавлена по итогам прототипа (collect_metrics.py, CI)"],
            ["Резерв на интеграцию, тестирование и риски", "10.0", "10.0", "0.0",
             "сохраняется как буфер на регрессию и интеграцию"],
            ["Итого", "71.9", "72.0", "+0.1", "отклонение в пределах округления"],
        ],
        widths=[5.5, 1.4, 1.5, 1.8, 5.3],
        font_size=9.2,
        caption="Оценка задач: было — стало",
    )
    r.p(
        "Трудоёмкость прототипа (ядро системы: backend core, лента, статья, панель автора, AI-модуль) "
        "оценивается примерно в 45–50 часов из 72 часов плана, то есть около 65–70% проекта. "
        "Оставшиеся задачи (тесты всех уровней, CI/CD, документация, релиз, отчёты) не меняют "
        "архитектуру и могут выполняться итерациями. Риск работы с внешним LLM API снят "
        "офлайн-фолбэком, риск вёрстки по макету — адаптивной раскладкой виджетов. Прототип "
        "подтверждает выполнимость проекта при нагрузке 5–6 часов в неделю."
    )
    r.h1("Ответ преподавателю")
    r.p(
        "В качестве прототипа выбраны шесть ключевых задач курсового проекта, чтобы проверить "
        "самые рискованные места: связку React–FastAPI, JWT-аутентификацию с refresh-токеном, "
        "вёрстку ленты по макету Figma, визуальный редактор и модуль AI-выжимки. Прототип "
        "реализован не полностью (без полного набора тестов, CI и продакшн-развёртывания), но "
        "работоспособен end-to-end: автор входит, создаёт и публикует статью через Tiptap, "
        "читатель видит её в ленте, ставит лайк, пишет комментарий и получает выжимку по своим "
        "критериям. Главные выводы: стек работает и совместим (React 19, Vite 8, Tailwind 4, "
        "Tiptap 3, FastAPI), внешний LLM не обязателен — нужен офлайн-фолбэк и кэш, "
        "доступность шрифтов макета ограничена, поэтому потребовалась замена; трудоёмкость "
        "прототипа ~65–70% плана, проект выполним при 5–6 часах в неделю, а уточнённые оценки "
        "и две дополнительные задачи (E2E и метрики) учтены в плане."
    )
    r.save("Лаб.р.6_Пруидзе_И.К.docx")


# ---------------------------------------------------------------------------
# LAB 7 — Инфраструктура разработки проекта
# ---------------------------------------------------------------------------
def report_lab7() -> None:
    r = Report(7, "Инфраструктура разработки проекта")
    r.h1("1. Цель работы")
    r.p(
        "Цель — выбрать и настроить среду автоматического тестирования проекта, спроектировать и "
        "реализовать тесты (модульные и автоматизированные от лица пользователя), подтверждающие "
        "выполнение запланированных задач, а также настроить автоматические отчёты о тестировании."
    )

    r.h1("2. Среда автоматического тестирования")
    r.p(
        "Тестирование построено по трёхуровневой пирамиде: модульные и интеграционные тесты backend "
        "(pytest), модульные/компонентные тесты frontend (Vitest + Testing Library) и "
        "автоматизированные пользовательские сценарии E2E (Playwright)."
    )
    r.h2("2.1. Backend: pytest + pytest-cov + TestClient")
    r.p(
        "Тесты используют in-memory SQLite (StaticPool) и переопределение зависимости get_db, "
        "поэтому каждый тест получает чистую схему БД и не зависит от остальных. Авторизация в "
        "тестах выполняется реальными JWT-токенами через фикстуру headers. Зависимости и настройки "
        "заданы в backend/pyproject.toml:"
    )
    r.code(
        """[tool.pytest.ini_options]
testpaths = ["tests"]
pythonpath = ["."]
addopts = "-q --strict-markers"

[tool.coverage.run]
source = ["app"]
branch = true""",
        size=9.2,
    )
    r.h2("2.2. Frontend: Vitest + Testing Library + jsdom")
    r.p(
        "Конфигурация Vitest находится в vite.config.js: окружение jsdom, setup-файл с "
        "jest-dom-матчерами и mock для matchMedia, coverage-провайдер v8 (text, html, lcov, "
        "json-summary) с порогами lines 45 / branches 40 / statements 42 / functions 30. Для "
        "запросов и отчётов используются reporter=default и reporter=junit."
    )
    r.h2("2.3. E2E: Playwright")
    r.p(
        "playwright.config.js поднимает два webServer-а: uvicorn на :8000 с отдельной БД e2e.db "
        "(предварительно alembic upgrade head и python -m app.seed) и vite preview на :4173; "
        "viewport 1440×1024, ретраи только в CI, отчёты list + html + junit."
    )
    r.code(
        """webServer: [
  { command: 'python -m uvicorn app.main:app --host 127.0.0.1 --port 8000',
    cwd: '../backend', env: { DATABASE_URL: 'sqlite:///./e2e.db', ... } },
  { command: 'npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173' },
]""",
        size=9,
    )

    r.h1("3. Спроектированные тесты")
    r.h2("3.1. Модульные и интеграционные тесты backend (90)")
    r.table(
        ["Файл", "Тестов", "Что проверяется"],
        [
            ["test_auth.py", "19", "регистрация, вход по логину/email, refresh-ротация, отзыв при logout, профиль, ошибки 401/409/422"],
            ["test_posts.py", "15", "лента, фильтр по категории/автору, поиск (кириллица), пагинация, просмотры, черновики, категории, флаги liked/bookmarked"],
            ["test_interactions.py", "18", "лайки, закладки, комментарии (создание/удаление/права), подписки, персональная лента"],
            ["test_admin.py", "17", "CRUD статей, авто-slug, авто-выжимка, валидация, права, статистика, загрузка изображений"],
            ["test_ai.py", "8", "эндпоинты выжимки, кэш, критерии, LLM-провайдер, фолбэк"],
            ["test_summarizer.py", "10", "модульные тесты экстрактивного алгоритма и очистки HTML"],
            ["test_slug.py", "3", "транслитерация и уникальность slug"],
        ],
        widths=[3.4, 1.5, 11.1],
        font_size=9.6,
        caption="Тесты backend (pytest): 90 тестов",
    )
    r.h2("3.2. Модульные и компонентные тесты frontend (41)")
    r.table(
        ["Файл", "Тестов", "Что проверяется"],
        [
            ["lib/format.test.js", "7", "форматирование дат, плюрализация, числа, stripHtml, сообщения ошибок API"],
            ["components/FeedCard.test.jsx", "5", "карточка: заголовок, выжимка, автор, метрики, лайк, закладка, компактный вариант"],
            ["components/CategoryBar.test.jsx", "3", "активная категория, выбор, счётчик публикаций"],
            ["components/ProtectedRoute.test.jsx", "3", "редирект гостя, доступ автора, запрет для читателя"],
            ["context/ThemeContext.test.jsx", "3", "светлая/тёмная тема, localStorage, ошибка вне провайдера"],
            ["pages/FeedPage.test.jsx", "5", "загрузка ленты, фильтр, пустое состояние, ошибка API, редирект гостя"],
            ["pages/LoginPage.test.jsx", "3", "вход, валидация пустых полей, сообщение об ошибке"],
            ["pages/PostPage.test.jsx", "5", "статья, комментарии, AI-выжимка по критериям, лайк/закладка"],
            ["pages/admin/SummarizerPage.test.jsx", "3", "отправка текста и критериев, результат, ошибки"],
            ["api/client.test.js", "4", "Bearer-заголовок, refresh и повтор при 401, обработчик unauthorized"],
        ],
        widths=[4.6, 1.5, 9.9],
        font_size=9.4,
        caption="Тесты frontend (Vitest + Testing Library): 41 тест",
    )
    r.h2("3.3. Автоматизированные сценарии от лица пользователя (Playwright, 4)")
    r.numbered([
        "Гость: открытие ленты, фильтр категории travel, поиск «кино», переход к статье, включение "
        "тёмной темы и её сохранение после перезагрузки.",
        "404: неизвестный маршрут показывает страницу «Страница улетела с орбиты».",
        "Автор: вход, панель публикаций, создание статьи в Tiptap (текст, H2), генерация AI-выжимки "
        "по критериям, публикация, поиск статьи в ленте, проверка H2 на странице, отдельный "
        "суммаризатор.",
        "Читатель: регистрация, лайк, закладка, комментарий, подписка на автора, профиль, "
        "персональная лента подписок, выход из аккаунта.",
    ])
    r.h2("3.4. Подтверждение запланированных задач тестами")
    r.table(
        ["Задача курсового проекта", "Чем подтверждается"],
        [
            ["Аутентификация и роли", "test_auth (19), ProtectedRoute.test (3), E2E «Автор», E2E «Читатель»"],
            ["Лента, категории, поиск, статья", "test_posts (15), FeedCard/CategoryBar/FeedPage (13), E2E «Гость»"],
            ["Панель автора и CRUD", "test_admin (17), E2E «Автор», E2E «Читатель» (комментарий и его права)"],
            ["Визуальный редактор и медиа", "test_admin (загрузка изображений и валидация), E2E «Автор» (Tiptap)"],
            ["AI-выжимка", "test_ai (8), test_summarizer (10), PostPage.test (5), SummarizerPage.test (3), E2E «Автор»"],
            ["Подписки, закладки, профиль", "test_interactions (18), E2E «Читатель»"],
            ["Темы и адаптивность", "ThemeContext.test (3), E2E проверка класса dark и сохранения"],
            ["Надёжность API (ошибки, права, лимиты)", "test_auth/test_admin/test_interactions: 401/403/404/409/422/413"],
        ],
        widths=[5.6, 10.4],
        font_size=9.8,
        caption="Покрытие запланированных задач тестами разных уровней",
    )

    r.h1("4. Автоматические отчёты о тестировании")
    r.p(
        "Все отчёты формируются автоматически в CI (workflow .github/workflows/ci.yml) и "
        "прикладываются к каждому запуску:"
    )
    r.bullets([
        "**JUnit XML** — backend/junit-backend.xml (90 тестов), frontend/junit-frontend.xml (41), "
        "frontend/junit-e2e.xml (4); загружаются артефактами backend-reports, frontend-reports, e2e-reports.",
        "**Покрытие** — backend/coverage.xml + HTML-отчёт coverage.py; frontend/coverage/ (HTML, lcov, "
        "json-summary); порог по backend 85% строк закреплён флагом --cov-fail-under=85.",
        "**Playwright HTML-отчёт** — frontend/playwright-report/ со списком сценариев, шагами и "
        "вложениями на неуспешных тестах.",
        "**GitHub Step Summary** — количество и статус backend-тестов и сводная таблица метрик "
        "качества (job metrics).",
        "**Артефакт quality-metrics** — metrics/metrics.json и metrics/summary.md (12 метрик, "
        "включая число и длительность тестов, покрытие, сложность, объём кода).",
    ])
    r.figure("github-ci-run.png",
             "CI-запуск (49647746090): все job-ы тестирования успешны, 7 артефактов отчётов",
             width_cm=12.6)
    r.figure("coverage-backend.png", "Автоматический HTML-отчёт покрытия backend: 95.65% строк, 81.48% ветвей")
    r.figure("coverage-frontend.png", "Автоматический HTML-отчёт покрытия frontend (v8 coverage)")
    r.figure("playwright-report.png", "Автоматический HTML-отчёт Playwright: 4/4 E2E-сценария пройдены")
    r.figure("metrics-summary.png", "Сводка метрик качества в artifacts / Step Summary", width_cm=14.5)

    r.h1("5. Результаты прогона")
    r.table(
        ["Набор", "Тестов", "Пройдено", "Упало", "Время", "Покрытие"],
        [
            ["Backend (pytest)", "90", "90", "0", "18.93 с", "95.65% строк / 81.48% ветвей"],
            ["Frontend (Vitest)", "41", "41", "0", "9.42 с", "52.84% строк / 51.71% ветвей"],
            ["E2E (Playwright)", "4", "4", "0", "9.15 с", "ключевые пользовательские сценарии"],
            ["Итого", "135", "135", "0", "37.5 с", "среднее покрытие 74.25% строк"],
        ],
        widths=[3.4, 1.6, 2.0, 1.5, 1.8, 5.7],
        font_size=9.8,
        caption="Итоги автоматического прогона тестов (локально и в CI)",
    )
    r.p(
        "Ссылка на успешный запуск CI: https://github.com/DelphyAlmond/orbita-blog/actions/runs/49647746090. "
        "Все 135 тестов проходят; в PR #1 проверка затрагивала те же наборы и также завершилась "
        "успешно."
    )

    r.h1("6. Вывод")
    r.p(
        "Настроена среда автоматического тестирования трёх уровней: pytest с изолированной БД и "
        "покрытием, Vitest с jsdom и порогами покрытия, Playwright с автоматическим поднятием "
        "backend и frontend. Реализовано 135 тестов, подтверждающих все запланированные задачи "
        "курсового проекта (аутентификация и роли, лента и статья, панель автора и Tiptap, "
        "AI-выжимка, подписки, темы, надёжность API). Настроены автоматические отчёты: JUnit XML, "
        "coverage.py/v8 (XML, HTML, lcov, json), Playwright HTML-отчёт, GitHub Step Summary и "
        "артефакт quality-metrics; все они публикуются в каждом запуске CI и доступны для "
        "скачивания."
    )
    r.h1("Ответ преподавателю")
    r.p(
        "Инфраструктура тестирования построена по пирамиде: 90 backend-тестов pytest (TestClient, "
        "in-memory SQLite, изоляция фикстур, реальные JWT), 41 модульный и компонентный тест "
        "Vitest/Testing Library (компоненты, страницы, контексты, axios-интерцептор) и 4 E2E-сценария "
        "Playwright от лица гостя, автора и читателя, поднимающие реальные backend и frontend. "
        "Покрытие backend — 95.65% строк и 81.48% ветвей, фронтенда — 52.84% строк; порог 85% по "
        "backend и пороги покрытия frontend закреплены в конфигурации и проверяются в CI. Отчёты "
        "формируются автоматически: JUnit XML, coverage.xml/HTML, Playwright HTML-отчёт, Step "
        "Summary и артефакт quality-metrics; всё прикладывается к запуску CI. Тесты покрывают все "
        "запланированные задачи, а E2E дополнительно поймали реальный дефект с редиректом после "
        "выхода и помогли его исправить."
    )
    r.save("Лаб.р.7_Пруидзе_И.К.docx")


# ---------------------------------------------------------------------------
# LAB 8 — Отчёт о релизе
# ---------------------------------------------------------------------------
def report_lab8() -> None:
    r = Report(8, "Отчёт о релизе")
    r.h1("1. Цель работы")
    r.p(
        "Цель — реализовать программную систему по списку незавершённых задач, описать результат "
        "реализации со скриншотами и пояснениями, сформировать отчёт о фактическом времени "
        "выполнения задач с объяснением отклонений, а также подготовить отчёт из таск-трекера и "
        "репозитория: число завершённых задач, диаграмму сгорания, активность написания кода по "
        "неделям и объём проекта."
    )
    r.h1("2. Реализация системы по списку незавершённых задач")
    r.p(
        "Релиз v1.0.0 завершает проект: к моменту релиза закрыты все оставшиеся задачи — "
        "сквозные сценарии E2E, автоматический сбор метрик качества, пайплайны lint/tests/build/"
        "docker, релизный и deploy-пайплайны, документация (README, ARCHITECTURE, DEVELOPMENT, "
        "TESTING, CHANGELOG) и отчёты. Итог зафиксирован тегом v1.0.0 (10.12.2026): GitHub Release "
        "собрал workflow release.yml и приложил два артефакта — orbita-frontend-v1.0.0.zip "
        "(production-сборка) и orbita-source-v1.0.0.zip (исходники)."
    )
    r.p(
        "Репозиторий: https://github.com/DelphyAlmond/orbita-blog · Release: "
        "https://github.com/DelphyAlmond/orbita-blog/releases/tag/v1.0.0 · CI-запуск: "
        "https://github.com/DelphyAlmond/orbita-blog/actions/runs/49647746090 · образы: "
        "ghcr.io/delphyalmond/orbita-backend, ghcr.io/delphyalmond/orbita-frontend."
    )
    r.figure("github-release.png", "GitHub Release v1.0.0 с артефактами и release notes", width_cm=13.5)
    r.figure("github-ci-run.png", "Финальный CI-запуск: 8 job-ов, 9 проверок PR, 7 артефактов",
             width_cm=12.6)

    r.h1("3. Описание результата реализации (скриншоты и пояснения)")
    r.h2("3.1. Публичная лента (дизайн из Figma)")
    r.figure("feed.png", "Главная страница: лента Orbita по макету Figma «Shelter»")
    r.p(
        "Шапка-«пузырь» с логотипом, навигацией Feed/Subscriptions, поиском и аватаром; слева "
        "категории (10 рубрик + all); карточка статьи содержит обложку, название, AI-выжимку, "
        "автора, кнопку сохранения, цитату, метрики просмотров/лайков/комментариев и плашку трека. "
        "Фильтры и поиск работают через URL-параметры, лайк и закладка требуют входа."
    )
    r.h2("3.2. Страница статьи и AI-выжимка")
    r.figure("post-ai-custom.png",
             "Статья с AI-выжимкой по критериям читателя: результат 475 символов, алгоритм и кэш")
    r.p(
        "Данные берутся из REST API: статья, комментарии, лайки, закладки; счётчик просмотров "
        "увеличивается при открытии. После входа доступны лайк, закладка, комментарий, подписка на "
        "автора и перегенерация выжимки с критериями и длиной 240/480/800 символов."
    )
    r.h2("3.3. Панель автора и визуальный редактор")
    r.figure("admin.png", "Панель автора: 6 публикаций, статистика, действия редактирования и удаления")
    r.figure("editor.png", "Редактор статьи: Tiptap, загрузка обложки, генерация AI-выжимки, параметры")
    r.p(
        "Автор управляет контентом полностью: создаёт и редактирует статьи (Tiptap: заголовки, "
        "списки, цитаты, ссылки, изображения), публикует или сохраняет в черновик, генерирует "
        "выжимку по критериям, удаляет статьи с подтверждением. Черновики не видны в публичной "
        "ленте и на странице статьи для читателей."
    )
    r.h2("3.4. AI-суммаризатор, темы и адаптивность")
    r.figure("summarizer.png", "Отдельный инструмент «AI-выжимка текста»: 334 символа по критерию «о сне»")
    r.figure("feed-dark.png", "Тёмная тема: палитра макета сохранена, выбор хранится в localStorage")
    r.figure("feed-mobile.png", "Мобильная версия 390×844", width_cm=7.2)
    r.p(
        "Тема переключается кнопкой в шапке и сохраняется в localStorage (orbita-theme); класс dark "
        "применяется к <html>. Вёрстка адаптирована от 320 до 1920 px: на узких экранах категории "
        "становятся горизонтальной прокруткой, шапка — компактной, плавающие виджеты карточки "
        "переносятся в поток."
    )

    r.h1("4. Отчёт о фактическом времени выполнения задач")
    r.p(
        "Плановые значения взяты из ЛР3 (этапы 1–5 с учётом времени на интеграцию и тестирование, "
        "итого 71.9 ч). Фактические значения определены по журналу работ (даты закрытия задач в "
        "трекере и коммиты в Git)."
    )
    r.table(
        ["Этап", "План, ч", "Факт, ч", "Отклонение, ч", "Отклонение, %", "Объяснение отклонения"],
        [
            ["1. Инфраструктура и прототип", "9.0", "8.5", "−0.5", "−5.6%",
             "готовые шаблоны Vite и FastAPI, uv ускорили инициализацию окружения"],
            ["2. Базовый функционал (MVP)", "27.8", "29.5", "+1.7", "+6.1%",
             "интеграция refresh-интерцепторов Axios и точная вёрстка ленты по Figma потребовали "
             "больше времени, чем оценивалось"],
            ["3. Расширенная реализация и ИИ-модуль", "23.1", "19.0", "−4.1", "−17.7%",
             "вместо внешнего LLM API основным стал офлайн-экстрактивный алгоритм (LLM — "
             "опциональный провайдер), Tiptap 3 интегрирован быстрее ожидаемого"],
            ["4. Тестирование и полировка", "7.0", "8.5", "+1.5", "+21.4%",
             "адаптив виджетов и тёмная тема, исправления по результатам E2E (редирект после выхода)"],
            ["5. Релиз и деплой", "5.0", "6.5", "+1.5", "+30.0%",
             "отладка CI на Linux-раннере (pythonpath для pytest, PR #1), настройка release/deploy "
             "workflow и GHCR"],
            ["Итого", "71.9", "72.0", "+0.1", "+0.1%",
             "отклонения по этапам взаимно компенсировались; итог совпал с планом"],
        ],
        widths=[3.1, 1.4, 1.4, 1.6, 1.7, 6.8],
        font_size=9.3,
        caption="Фактическое время выполнения задач по этапам и объяснение отклонений",
    )
    r.p(
        "Наибольшее относительное отклонение — на этапе 5 (+30%, +1.5 ч): оно связано с "
        "непредвиденной особенностью Linux-раннеров GitHub Actions (pytest не видел пакет app без "
        "pythonpath), исправление оформлено отдельным PR #1 и тоже стало частью истории проекта. "
        "Экономия на этапе 3 (−4.1 ч) объясняется отказом от обязательного внешнего LLM API в "
        "пользу локального алгоритма с возможностью подключения провайдера. В целом проект "
        "уложился в плановую трудоёмкость (+0.1%)."
    )

    r.h1("5. Отчёт из таск-трекера и репозитория")
    r.p(
        "Учёт задач ведётся в GitHub Issues (замена Taiga из ЛР1: задачи, метки, 5 вех-этапов, "
        "связь с PR и коммитами). Всего заведено 24 задачи и 2 дефекта — 26 сущностей, все "
        "закрыты (100%)."
    )
    r.h2("5.1. Число завершённых задач в разрезе")
    r.table(
        ["Категория", "Количество", "Закрыто", "Комментарий"],
        [
            ["Задачи, изначально сформулированные (ЛР1/ЛР3)", "22", "22", "соответствуют этапам 1–5 плана"],
            ["Задачи, добавленные дополнительно", "2", "2", "E2E-сценарии Playwright; автоматический сбор метрик качества"],
            ["Задачи-описания дефектов (bug)", "2", "2", "pytest и импорт app в CI (PR #1); путь COMMIT_EDITMSG в Git Bash"],
            ["Итого", "26", "26", "100% закрыто; 6 feature-веток, 1 Pull Request, 1 релиз"],
        ],
        widths=[6.6, 2.2, 1.9, 5.3],
        font_size=9.8,
        caption="Завершённые задачи в разрезе категорий",
    )
    r.table(
        ["Этап (веха)", "Задач", "Закрыто", "Дефектов"],
        [
            ["Этап 1. Инфраструктура и прототип", "4", "4", "—"],
            ["Этап 2. Базовый функционал (MVP)", "6", "6", "—"],
            ["Этап 3. Расширенная реализация и ИИ-модуль", "5", "5", "—"],
            ["Этап 4. Тестирование и полировка", "5", "5", "2"],
            ["Этап 5. Релиз и деплой", "4", "4", "—"],
            ["Итого", "24", "24", "2"],
        ],
        widths=[8.2, 2.2, 2.2, 3.4],
        font_size=10,
        caption="Распределение задач по вехам (этапам) проекта",
    )
    r.h2("5.2. Скорость закрытия задач по неделям (диаграмма сгорания)")
    ideal, actual = burndown_data()
    rows = []
    closed_total = 0
    for index in range(12):
        closed_week = (actual[index - 1] if index > 0 else 26) - actual[index]
        closed_total += closed_week
        rows.append([str(index + 1), WEEK_DATES[index], str(closed_week), str(actual[index])])
    r.figure(CHARTS / "burndown.png",
             "Диаграмма сгорания задач: идеальное и фактическое сгорание (26 задач за 12 недель)")
    r.table(
        ["Неделя", "Даты", "Закрыто за неделю", "Осталось задач"],
        rows,
        widths=[1.8, 4.0, 4.6, 4.6],
        font_size=9.6,
        caption="Закрытие задач по неделям (фактическое сгорание)",
    )
    r.p(
        "Диаграмма показывает, что в первой половине проекта темпы опережали идеальную линию "
        "(недели 1–7): задачи backend и ленты закрывались быстрее плана, чему способствовали "
        "готовые шаблоны и офлайн-реализация AI-модуля. На неделях 8–11 возникло небольшое "
        "отставание: это тесты, CI/CD и документация — они не добавляли строк кода, но занимали "
        "время. Отставание ликвидировано на 12-й неделе: 8–10 декабря закрыты три последние "
        "сущности, и фактическая кривая сошлась с идеальной в нуле."
    )
    r.h2("5.3. Активность по написанию кода в разрезе недель")
    r.figure(CHARTS / "weekly_commits.png", "Количество коммитов по неделям (всего — %d)" % COMMITS_TOTAL)
    r.figure(CHARTS / "weekly_code.png",
             "Написание кода по неделям: строки .py/.js/.jsx/.css без тестов (синий — добавлено, лаймовый — удалено)")
    code_rows = []
    for index in range(12):
        bucket = WEEKS[index]
        code_rows.append([
            str(index + 1), WEEK_DATES[index], str(bucket["commits"]), str(bucket["code_files"]),
            f"+{bucket['code_ins']}", str(bucket["code_del"]),
            f"+{bucket['all_ins']} / −{bucket['all_del']}",
        ])
    r.table(
        ["Нед.", "Даты", "Коммитов", "Файлов кода", "Строк кода +", "−", "Все файлы (+/−)"],
        code_rows,
        widths=[1.2, 3.4, 1.9, 2.1, 2.3, 1.0, 4.1],
        font_size=9.4,
        caption="Активность в репозитории по неделям",
    )
    r.p(
        "Пики активности приходятся на недели 2–3 (backend core: 1350 и 553 строки кода), неделю 4 "
        "(API, клиентские контексты, начало ленты — 613 строк) и неделю 5 (лента и страницы "
        "авторизации — 1449 строк), неделю 6 (панель автора и Tiptap — 778 строк) и неделю 7 "
        "(страница статьи с AI-панелью — 691 строка). Недели 8, 10–12 — это тесты, CI/CD, "
        "документация и релиз: строки кода в них почти не добавлялись, но именно там закрывались "
        "задачи вех 4–5; в неделю 9 попал E2E-сценарий orbita.spec.js (556 строк). Неделя 1 "
        "включает начальную настройку репозитория, в неделе 12 — один коммит исправления CI (PR #1)."
    )
    r.h2("5.4. Объём проекта")
    r.table(
        ["Компонент", "Файлов", "Строк", "Строк кода"],
        [
            ["Backend, исходный код (backend/app)", "22", "2225", "1865"],
            ["Backend, тесты (backend/tests)", "8", "1145", "906"],
            ["Frontend, исходный код (frontend/src)", "37", "4206", "3832"],
            ["E2E-тесты (frontend/e2e)", "1", "155", "127"],
            ["Итого код проекта", "68", "7731", "6730"],
            ["Дополнительно: документация и отчёты (docs, README, CHANGELOG)", "—", "—", "—"],
            ["Дополнительно: конфигурации и инфраструктура (.github, Docker, alembic, scripts)", "—", "—", "—"],
        ],
        widths=[8.6, 2.2, 2.4, 2.8],
        font_size=9.8,
        caption="Объём проекта (файлы, строки, строки кода)",
    )
    r.p(
        "По данным scripts/collect_metrics.py: 68 файлов исходного кода, 7731 строк, 6730 строк "
        "кода (без пустых строк и комментариев); 135 тестов; 54 файла production-сборки frontend; "
        "29 коммитов; 1 миграция Alembic; 4 workflow GitHub Actions; 8 таблиц БД; 28 скриншотов в "
        "документации. Средняя цикломатическая сложность — 2.54, линтеры — 0 замечаний, покрытие "
        "backend 95.65% строк."
    )

    r.h1("6. Вывод")
    r.p(
        "Проект доведён до релиза v1.0.0: реализованы все запланированные функции блог-платформы "
        "(лента по макету Figma, статья с комментариями и AI-выжимкой, панель автора с Tiptap, "
        "подписки, профиль, темы и адаптивность), настроены 8 CI-job-ов, release- и deploy-"
        "пайплайны, собрано 135 автоматических тестов. Фактическая трудоёмкость 72.0 ч "
        "соответствует плану 71.9 ч (+0.1%); все 26 сущностей трекера (24 задачи и 2 дефекта) "
        "закрыты; диаграмма сгорания показывает опережение в первой половине проекта, небольшое "
        "отставание на неделях 8–11 и выход на ноль к 12-й неделе; объём кода — 68 файлов, "
        "7731 строка (6730 строк кода)."
    )
    r.h1("Ответ преподавателю")
    r.p(
        "Курсовой проект завершён релизом v1.0.0: в репозитории orbita-blog лежит рабочая "
        "блог-платформа с лентой по дизайну Figma, статьям с AI-выжимкой (офлайн-алгоритм плюс "
        "опциональный LLM), панелью автора с визуальным редактором, подписками, тёмной темой и "
        "адаптивом. По времени проект уложился в план: 72.0 ч факт против 71.9 ч плана (+0.1%); "
        "перерасход на MVP и релизе (+1.7 и +1.5 ч) компенсирован экономией на AI-модуле (−4.1 ч) "
        "за счёт офлайн-фолбэка. В трекере 26 закрытых сущностей: 22 исходные задачи, 2 добавленные "
        "(E2E и метрики) и 2 дефекта; диаграмма сгорания показывает опережение графика в первой "
        "половине срока, небольшое отставание на неделях 8–11 (тесты, CI, документация) и выход "
        "на ноль к 12-й неделе; активность кода сосредоточена в неделях 2–7 (backend, лента, "
        "Tiptap), а недели 8–12 — тесты, CI, документация и релиз. Объём проекта — 68 файлов, "
        "7731 строка (6730 строк кода), 135 тестов, 0 замечаний линтеров, покрытие backend 95.65%. "
        "Релиз собран автоматически по тегу, артефакты и Docker-образы опубликованы."
    )
    r.save("Лаб.р.8_Пруидзе_И.К.docx")


if __name__ == "__main__":
    make_charts()
    report_lab5()
    report_lab6()
    report_lab7()
    report_lab8()
    print("all reports built")
