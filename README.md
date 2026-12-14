# J. Sai Charan Teja

[![J. Sai Charan Teja workflow](docs/flow.svg)](dist/assets/charan-intro.mp4)

[Watch the 39-second introduction](dist/assets/charan-intro.mp4) · [Run locally](#run-locally) · [Guided tour](docs/WALKTHROUGH.md) · [Setup and architecture](docs/SETUP.md)

## Engineering portfolio

Four interactive case studies connect the application screens to their source code. Start with the 3D processor on the home page, then try a visit, a support conversation, a camera event or a fictional site assessment.

## Run locally

Use Python 3 from the repository root. The site is static and has no build step.

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [the portfolio](http://127.0.0.1:8080/). The **Watch intro** button opens a captioned introduction. Select **Separate layers** to expand the processor, or pause motion from the navigation bar.

## Featured work

| Source repository | Try this | Page source | Video |
| --- | --- | --- | --- |
| [Face Recognition Attendance Management](https://github.com/sai-charan-tech/face-recognition-attendance-management) | Check the 11:00 threshold | [Page](dist/projects/smart-attendance.html#demo) | [Film](dist/assets/tours/attendance.mp4) |
| [OmniSupport AI](https://github.com/sai-charan-tech/AI-CUSTOMER-CHAT-SUPPORT-SYSTEM) | Ask for an order update in Telugu | [Page](dist/projects/ai-customer-support.html#demo) | [Film](dist/assets/tours/customer.mp4) |
| [AI Security Camera](https://github.com/sai-charan-tech/Ai-based-secuity-camera) | Compare two visitor events | [Page](dist/projects/ai-security-camera.html#scene) | [Film](dist/assets/tours/camera.mp4) |
| [NIRMAN](https://github.com/sai-charan-tech/Nirman-House-Constrcution-guider) | Move a plot away from water | [Page](dist/projects/nirman.html#scene) | [Film](dist/assets/tours/nirman.mp4) |

## Repository map

| Path | Contents |
| --- | --- |
| [dist/index.html](dist/index.html) | Introduction, featured work, coding snapshot and background |
| [dist/projects](dist/projects) | Four main case studies and six smaller experiments |
| [dist/assets](dist/assets) | Motion controls, demo logic, project diagrams and local media |
| [vercel.json](vercel.json) | Static output directory, clean URLs and response headers |
| [test_site.py](test_site.py) | Dependency-free local link and asset checks |

The public edition uses social links for contact. The demos use fictional inputs and run without project credentials, camera permissions or a database. The coding totals are a snapshot.

[GitHub profile](https://github.com/sai-charan-tech) · [LeetCode](https://leetcode.com/u/Sai_012/)
