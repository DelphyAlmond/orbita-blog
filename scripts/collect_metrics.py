"""Collect software quality metrics for the Orbita project (lab 5).

The script aggregates metrics from real tool outputs:
  * linter errors/warnings (ruff + eslint JSON reports)
  * cyclomatic complexity (radon)
  * test coverage (coverage.py XML + vitest json-summary)
  * tests passed/failed and duration (JUnit XML files)
  * source code size (files, lines, code lines)
  * git process metrics (commit count, average commit size, weekly activity)

Usage (from the repository root):
    python scripts/collect_metrics.py

Missing reports are tolerated — the corresponding metric is reported as null.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from collections import Counter
from datetime import date, datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT / "backend"
FRONTEND = ROOT / "frontend"
OUT_DIR = ROOT / "metrics"


def _load_json(path: Path):
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return None


def lint_metrics() -> dict:
    ruff = _load_json(BACKEND / "ruff-report.json")
    eslint = _load_json(FRONTEND / "eslint-report.json")
    result = {
        "ruff_issues": None,
        "eslint_issues": None,
        "lint_issues_total": None,
    }
    if isinstance(ruff, list):
        result["ruff_issues"] = sum(len(item.get("messages", [])) for item in ruff)
    if isinstance(eslint, list):
        result["eslint_issues"] = sum(len(item.get("messages", [])) for item in eslint)
    if result["ruff_issues"] is not None or result["eslint_issues"] is not None:
        result["lint_issues_total"] = (result["ruff_issues"] or 0) + (
            result["eslint_issues"] or 0
        )
    return result


def complexity_metrics() -> dict:
    result = {"avg_cyclomatic_complexity": None, "max_cyclomatic_complexity": None}
    try:
        proc = subprocess.run(
            [sys.executable, "-m", "radon", "cc", "app", "-s", "-j"],
            cwd=BACKEND,
            capture_output=True,
            text=True,
            timeout=120,
        )
        data = json.loads(proc.stdout or "{}")
    except Exception:  # noqa: BLE001 - metric collection must never fail the build
        return result

    scores: list[int] = []
    for blocks in data.values():
        for block in blocks or []:
            scores.append(int(block.get("complexity", 0)))
    if scores:
        result["avg_cyclomatic_complexity"] = round(sum(scores) / len(scores), 2)
        result["max_cyclomatic_complexity"] = max(scores)
    return result


def _coverage_xml(path: Path) -> tuple[float | None, float | None]:
    if not path.exists():
        return None, None
    try:
        root = ET.parse(path).getroot()
        line_rate = root.attrib.get("line-rate")
        branch_rate = root.attrib.get("branch-rate")
        return (
            round(float(line_rate) * 100, 2) if line_rate is not None else None,
            round(float(branch_rate) * 100, 2) if branch_rate is not None else None,
        )
    except Exception:  # noqa: BLE001
        return None, None


def coverage_metrics() -> dict:
    backend_lines, backend_branches = _coverage_xml(BACKEND / "coverage.xml")
    frontend_summary = _load_json(FRONTEND / "coverage" / "coverage-summary.json")
    frontend_lines = frontend_branches = None
    if isinstance(frontend_summary, dict) and "total" in frontend_summary:
        total = frontend_summary["total"]
        frontend_lines = total.get("lines", {}).get("pct")
        frontend_branches = total.get("branches", {}).get("pct")

    all_lines = [v for v in (backend_lines, frontend_lines) if v is not None]
    all_branches = [v for v in (backend_branches, frontend_branches) if v is not None]
    return {
        "backend_line_coverage_pct": backend_lines,
        "backend_branch_coverage_pct": backend_branches,
        "frontend_line_coverage_pct": frontend_lines,
        "frontend_branch_coverage_pct": frontend_branches,
        "avg_line_coverage_pct": round(sum(all_lines) / len(all_lines), 2) if all_lines else None,
        "avg_branch_coverage_pct": (
            round(sum(all_branches) / len(all_branches), 2) if all_branches else None
        ),
    }


def _junit(path: Path) -> dict | None:
    if not path.exists():
        return None
    try:
        root = ET.parse(path).getroot()
        suites = [root] if root.tag == "testsuite" else list(root.findall("testsuite"))
        tests = failures = errors = skipped = 0
        time_seconds = 0.0
        for suite in suites:
            tests += int(float(suite.attrib.get("tests", 0)))
            failures += int(float(suite.attrib.get("failures", 0)))
            errors += int(float(suite.attrib.get("errors", 0)))
            skipped += int(float(suite.attrib.get("skipped", 0)))
            time_seconds += float(suite.attrib.get("time", 0))
        return {
            "tests": tests,
            "passed": tests - failures - errors - skipped,
            "failed": failures + errors,
            "skipped": skipped,
            "duration_seconds": round(time_seconds, 2),
        }
    except Exception:  # noqa: BLE001
        return None


def test_metrics() -> dict:
    suites = {
        "backend": _junit(BACKEND / "junit-backend.xml"),
        "frontend_unit": _junit(FRONTEND / "junit-frontend.xml"),
        "e2e": _junit(FRONTEND / "junit-e2e.xml"),
    }
    total = {"tests": 0, "passed": 0, "failed": 0, "duration_seconds": 0.0}
    for value in suites.values():
        if not value:
            continue
        total["tests"] += value["tests"]
        total["passed"] += value["passed"]
        total["failed"] += value["failed"]
        total["duration_seconds"] += value["duration_seconds"]
    total["duration_seconds"] = round(total["duration_seconds"], 2)
    return {"suites": suites, "total": total}


def _count_loc(directory: Path, suffixes: tuple[str, ...]) -> dict:
    files = 0
    lines = 0
    code_lines = 0
    for path in directory.rglob("*"):
        if not path.is_file() or path.suffix not in suffixes:
            continue
        if any(part in {"node_modules", "dist", "coverage", ".venv", "__pycache__"} for part in path.parts):
            continue
        files += 1
        try:
            text = path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        for line in text.splitlines():
            lines += 1
            stripped = line.strip()
            if stripped and not stripped.startswith(("//", "#", "/*", "*", "--")):
                code_lines += 1
    return {"files": files, "lines": lines, "code_lines": code_lines}


def size_metrics() -> dict:
    backend_src = _count_loc(BACKEND / "app", (".py",))
    backend_tests = _count_loc(BACKEND / "tests", (".py",))
    frontend_src = _count_loc(FRONTEND / "src", (".js", ".jsx", ".css"))
    frontend_e2e = _count_loc(FRONTEND / "e2e", (".js",))
    total = {
        key: backend_src[key] + backend_tests[key] + frontend_src[key] + frontend_e2e[key]
        for key in ("files", "lines", "code_lines")
    }
    return {
        "backend_source": backend_src,
        "backend_tests": backend_tests,
        "frontend_source": frontend_src,
        "e2e_tests": frontend_e2e,
        "total": total,
    }


def git_metrics() -> dict:
    def git(*args: str) -> str:
        try:
            return subprocess.run(
                ["git", *args], cwd=ROOT, capture_output=True, text=True, timeout=60
            ).stdout
        except Exception:  # noqa: BLE001
            return ""

    log = git("log", "--pretty=format:%H%x09%ad%x09%s", "--date=short")
    commits = [line.split("\t") for line in log.splitlines() if line.count("\t") >= 2]
    weekly: Counter[str] = Counter()
    for commit in commits:
        try:
            day = datetime.strptime(commit[1], "%Y-%m-%d").date()
            monday = day - timedelta(days=day.weekday())
            weekly[monday.isoformat()] += 1
        except ValueError:
            continue

    numstat = git("log", "--numstat", "--pretty=format:--COMMIT--")
    changed_files = 0
    changed_lines = 0
    for line in numstat.splitlines():
        if line == "--COMMIT--" or not line.strip():
            continue
        parts = line.split("\t")
        if len(parts) == 3:
            insertions, deletions = parts[0], parts[1]
            if insertions.isdigit() and deletions.isdigit():
                changed_files += 1
                changed_lines += int(insertions) + int(deletions)

    commit_count = len(commits)
    authors = git("shortlog", "-s", "-n", "HEAD").strip().splitlines()
    return {
        "commits_total": commit_count,
        "commits_per_week": round(commit_count / max(len(weekly), 1), 2) if weekly else None,
        "weekly_commit_activity": dict(sorted(weekly.items())),
        "avg_commit_changed_files": (
            round(changed_files / commit_count, 2) if commit_count else None
        ),
        "avg_commit_changed_lines": (
            round(changed_lines / commit_count, 2) if commit_count else None
        ),
        "authors": authors,
        "last_commit_date": (commits[0][1] if commits else None),
    }


def build_metrics() -> dict:
    dist = FRONTEND / "dist"
    result = {"frontend_bundle_built": dist.exists(), "frontend_bundle_files": 0}
    if dist.exists():
        result["frontend_bundle_files"] = sum(1 for p in dist.rglob("*") if p.is_file())
    return result


def collect() -> dict:
    return {
        "project": "Orbita blog platform",
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "lint": lint_metrics(),
        "complexity": complexity_metrics(),
        "coverage": coverage_metrics(),
        "tests": test_metrics(),
        "size": size_metrics(),
        "git": git_metrics(),
        "build": build_metrics(),
    }


def _fmt(value) -> str:
    if value is None:
        return "—"
    if isinstance(value, float):
        return f"{value:.2f}".rstrip("0").rstrip(".")
    return str(value)


def to_markdown(metrics: dict) -> str:
    lint = metrics["lint"]
    complexity = metrics["complexity"]
    coverage = metrics["coverage"]
    tests = metrics["tests"]
    size = metrics["size"]
    git = metrics["git"]
    rows = [
        ("Ошибки/предупреждения линтеров (ruff + eslint)", lint["lint_issues_total"]),
        ("Цикломатическая сложность: средняя / максимальная", f"{_fmt(complexity['avg_cyclomatic_complexity'])} / {_fmt(complexity['max_cyclomatic_complexity'])}"),
        ("Покрытие кода тестами: строки, avg %", coverage["avg_line_coverage_pct"]),
        ("Покрытие ветвлений: avg %", coverage["avg_branch_coverage_pct"]),
        ("Покрытие backend: строки / ветки, %", f"{_fmt(coverage['backend_line_coverage_pct'])} / {_fmt(coverage['backend_branch_coverage_pct'])}"),
        ("Покрытие frontend: строки / ветки, %", f"{_fmt(coverage['frontend_line_coverage_pct'])} / {_fmt(coverage['frontend_branch_coverage_pct'])}"),
        ("Тестов пройдено / всего / упало", f"{tests['total']['passed']} / {tests['total']['tests']} / {tests['total']['failed']}"),
        ("Время выполнения тестов, с", tests["total"]["duration_seconds"]),
        ("Объём проекта: файлов / строк / строк кода", f"{size['total']['files']} / {size['total']['lines']} / {size['total']['code_lines']}"),
        ("Частота коммитов (всего / в неделю)", f"{git['commits_total']} / {_fmt(git['commits_per_week'])}"),
        ("Средний размер коммита: файлов / строк", f"{_fmt(git['avg_commit_changed_files'])} / {_fmt(git['avg_commit_changed_lines'])}"),
        ("Собрано frontend-файлов в dist", metrics["build"]["frontend_bundle_files"]),
    ]
    lines = [
        "# Метрики качества проекта Orbita",
        "",
        f"_Сформировано автоматически: {metrics['generated_at']}_",
        "",
        "| Метрика | Значение |",
        "|---|---|",
    ]
    lines += [f"| {name} | {value} |" for name, value in rows]
    lines += ["", "## Активность по неделям (коммиты)", ""]
    weekly = git["weekly_commit_activity"]
    if weekly:
        lines += ["| Неделя (пн) | Коммитов |", "|---|---|"]
        lines += [f"| {week} | {count} |" for week, count in weekly.items()]
    else:
        lines.append("_данные git недоступны_")
    return "\n".join(lines) + "\n"


def main() -> int:
    metrics = collect()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "metrics.json").write_text(
        json.dumps(metrics, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    markdown = to_markdown(metrics)
    (OUT_DIR / "summary.md").write_text(markdown, encoding="utf-8")
    print(markdown)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
