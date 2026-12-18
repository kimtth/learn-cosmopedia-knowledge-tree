# Knowledge Tree

> 🌐 [Website](https://kimtth.github.io/learn-cosmopedia-knowledge-tree//)🔹Part of [Cosmopedia](https://github.com/kimtth/learn-cosmopedia-pub), a multilingual concise encyclopedia project.

Knowledge Tree maps how ideas developed and thinkers influenced one another over time in one chart per subject, with related people, buildings, artworks, and Wikipedia links in multiple languages.

<div align="center">

<!-- [Watch or download the MP4 demo](screenshots/knowledge-tree-demo.mp4) · Browse the 59-subject explorer, explore five periods of computing history, and preview four languages. -->

<table>
  <tr>
    <th align="center"><div align="center">English</div></th>
    <th align="center"><div align="center">Korean<br>(한국어)</div></th>
    <th align="center"><div align="center">Japanese<br>(日本語)</div></th>
    <th align="center"><div align="center">Simplified Chinese<br>(简体中文)</div></th>
  </tr>
  <tr>
    <td align="center"><a href="screenshots/01-viewer-english.png"><img src="screenshots/01-viewer-english.png" alt="English viewer showing Ada Lovelace's details" width="262"></a></td>
    <td align="center"><a href="screenshots/02-viewer-korean.png"><img src="screenshots/02-viewer-korean.png" alt="Korean viewer showing Alan Turing's details" width="262"></a></td>
    <td align="center"><a href="screenshots/03-viewer-japanese.png"><img src="screenshots/03-viewer-japanese.png" alt="Japanese viewer showing Hayao Miyazaki's details in the Japanese cinema tree" width="262"></a></td>
    <td align="center"><a href="screenshots/04-viewer-chinese.png"><img src="screenshots/04-viewer-chinese.png" alt="Simplified Chinese viewer showing portraits and Confucius's details in the Chinese thought tree" width="262"></a></td>
  </tr>
</table>

<a href="screenshots/05-viewer-tree-depth.png">A full tree</a> can be deep. This one spans five periods, from Pascal to large language models.
</div>

## Explore a chart

For example, the computer science chart connects Jacquard's punched-card loom to Babbage's Analytical Engine, then to Ada Lovelace's notes on the machine. The timeline shows when each appeared. The links show how a technique from weaving became part of a design for a general-purpose computer.

## Subjects & Sources

Browse **59 subjects**, grouped by area from most to least populated, with subjects alphabetized within each group.

| Society & Human Behavior | Philosophy, Religion & Mythology | Natural Sciences & Medicine |
| --- | --- | --- |
| 1. Academic Disciplines<br>2. Cultural Anthropology<br>3. Economics<br>4. Educational Theory<br>5. International Relations<br>6. Legal Scholarship<br>7. Linguistics<br>8. Management Studies<br>9. Military Strategy<br>10. Political Science<br>11. Psychoanalysis<br>12. Psychology<br>13. Sociology | 14. Bible<br>15. Buddhist Thought<br>16. Chinese Thought<br>17. Christian Denominations<br>18. Christian Theology<br>19. Greek and Roman Mythology<br>20. Indian Philosophy<br>21. Islamic Philosophy<br>22. Korean Thought<br>23. Myth Studies<br>24. Philosophy of Science<br>25. Religious Studies<br>26. Western Philosophy | 27. Astronomy<br>28. Biology<br>29. Chemistry<br>30. Geography<br>31. Geologic Time Scale<br>32. Geology<br>33. Medicine<br>34. Modern Biology<br>35. Neuroscience<br>36. Physics<br>37. Tree of Life |

| Arts & Literature | Mathematics, <br> Computing & Engineering | History & Civilizations |
| --- | --- | --- |
| 38. Architecture<br>39. Art History<br>40. Art Styles<br>41. Cinema<br>42. Dance<br>43. Japanese Cinema<br>44. Literature<br>45. Japanese Literature<br>46. Music<br>47. Photography<br>48. Theatre | 49. Computer Science<br>50. Engineering<br>51. Engineering Mathematics<br>52. Logic<br>53. Mathematics<br>54. Statistics | 55. Archaeology<br>56. Chinese Dynasties<br>57. Historiography<br>58. Language Families<br>59. World History |

### Sources

- **Inspiration:** The project was inspired by [*Botong-ui Gyoyang*](https://books.google.com/books?vid=ISBN9791155401170) (ISBN 9791155401170), [*Gakumon no Shikumi Jiten*](https://ci.nii.ac.jp/ncid/BB21129196) (ISBN 9784534053688), [*The Knowledge Web*](https://www.simonandschuster.com/books/The-Knowledge-Web/James-Burke/9780684859354) [(web-ui)](https://github.com/knowledge-web/kweb-ui) (ISBN 9780684859354).
- **Chart data:** Wikipedia and other cited references were used to revise and expand the charts and to develop nine additional charts: Bible, Buddhist Thought, Chinese Thought, Computer Science, Greek and Roman Mythology, Indian Philosophy, Islamic Philosophy, Korean Thought, and Modern Biology.
- **Images:** Portraits and artwork thumbnails come from Wikimedia Commons via Wikidata.

## Try it

If `viewer/img/` is missing, extract [`sources/img.zip`](sources/img.zip) into `viewer/`. Then open [`viewer/index.html`](viewer/index.html) in a browser. See the [viewer README](viewer/README.md) for setup details.

## Publish on GitHub Pages

Commit and push `main` with the extracted `viewer/img/` folder. In the repository's **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, and save.

The root `index.html` redirects visitors to the viewer. `.nojekyll` keeps GitHub Pages from processing the site with Jekyll, so it serves `viewer/data/_index.js` as-is.

The viewer uses prebuilt data in `viewer/data/` and does not need `sources/` to deploy or run. The chart sources, correction records, and people metadata live in `sources/`.

## Contributing

To add a new tree, use the [`generate-knowledge-tree`](.github/skills/generate-knowledge-tree/SKILL.md) agent skill with GitHub Copilot or another agent that supports skills. For example:

> Use the generate-knowledge-tree skill to add a knowledge tree of astronomy.

The skill researches the subject on Wikipedia and writes the chart as Mermaid in `sources/consolidated/<locale>/` in English, Korean, Japanese, and Simplified Chinese. It links people and works to Wikidata, adds freely licensed thumbnails to `sources/img.zip` and `viewer/credits.html`, and builds the viewer data. Its scripts need only Node.js 18 or later. Before you open a pull request, check the new chart in the viewer in each language.
