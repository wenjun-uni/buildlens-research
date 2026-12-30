# BuildLens · Product research and idea validation

![BuildLens](showcase/cover.svg)

[简体中文](README.md) · [Architecture & roadmap · 中文](DEVELOPMENT.md) · [Checks](https://github.com/wenjun-uni/buildlens-research/actions/workflows/checks.yml) · [Watch demo](showcase/demo.gif) · [Releases](https://github.com/wenjun-uni/buildlens-research/releases)

Start with a specific problem, inspect how other products handle it and design a small experiment. BuildLens includes two independent local workspaces. Start with Desktop for research and open Ideas when you want to plan a test.

![BuildLens · Sample session](showcase/preview.png)

<details>
<summary>View the walkthrough</summary>

Browse local case studies and estimate a quote.

![View the walkthrough](showcase/demo.gif)

</details>

## Desktop 3.2

Use macOS, Node.js 22.13 or later in the 22.x line, npm 10 and a recent Chrome browser. Start in the repository root.

```sh
cd desktop
npm ci
npm run build
npm start
```

Open the [research desk](http://127.0.0.1:4337/). Try a question such as “How do meeting notes distinguish commitments from proposals?” Pick a case and compare the report with the original source.

## Ideas 1.5

Open a second terminal at the repository root.

```sh
cd ideas
npm ci
npm run build
npm start
```

Open the [local preview](http://127.0.0.1:4320/preview). Record the problem in **痛点本**, compare examples in **灵感雷达** and outline an experiment in **方案工坊**. Rebuild and restart each workspace after source changes. Ctrl+C stops its foreground process.

## Data and limits

Desktop includes 650 linked references. Ideas includes a reduced sample catalog and an empty YC index. Local search uses keywords. The subscription UI is a demonstration.

Keep both servers local. Do not expose preview routes through a proxy or tunnel. Local browser storage and the two BuildLens folders under macOS Application Support can hold research notes, a SQLite database and keys. Use fictional test data. Opening references, refreshing feeds and enabling external models can send data over the network. Provider calls may incur charges.

Review [Desktop notices](desktop/THIRD-PARTY-NOTICES.txt) and [Ideas notices](ideas/THIRD-PARTY-NOTICES.txt) for attribution.

## Related projects

[BuildLens New Tab](https://github.com/wenjun-uni/buildlens-new-tab) · [Learn by Building](https://github.com/wenjun-uni/learn-by-building) · [All projects](https://github.com/wenjun-uni/wenjun-uni)

## License

[MIT](LICENSE) applies to the original code contributed here. Upstream code, third-party data, assets and trademarks retain their own terms.
