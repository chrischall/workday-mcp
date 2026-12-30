# Changelog

## [1.11.0](https://github.com/chrischall/workday-mcp/compare/v1.10.1...v1.11.0) (2026-12-30)


### Features

* **absence:** find a request by date, search a long archive, and list statuses ([#243](https://github.com/chrischall/workday-mcp/issues/243)) ([f24cea1](https://github.com/chrischall/workday-mcp/commit/f24cea161a8f029e8be55b27021b1d339e99665b))
* **absence:** list handled absence requests, and report the decision as their status ([#240](https://github.com/chrischall/workday-mcp/issues/240)) ([3c31760](https://github.com/chrischall/workday-mcp/commit/3c31760137ad9060218be7e0b82471fef9bd32b3))


### Bug Fixes

* **absence:** keep an empty absence list in the same shape as a full one ([#241](https://github.com/chrischall/workday-mcp/issues/241)) ([1509a25](https://github.com/chrischall/workday-mcp/commit/1509a2566d667436f6a9b5b10b8894648bf9dc6c))
* **deps:** Bump @fetchproxy/server from 3.9.0 to 3.10.0 in the production-dependencies group ([#238](https://github.com/chrischall/workday-mcp/issues/238)) ([3c3670e](https://github.com/chrischall/workday-mcp/commit/3c3670eed362b0ff2bdf639bf76b24a75d82e46d))
* **deps:** bump @fetchproxy/server to 3.10.1 so a hung bridge host no longer stalls requests ([#245](https://github.com/chrischall/workday-mcp/issues/245)) ([53dd0e2](https://github.com/chrischall/workday-mcp/commit/53dd0e2f13b842f89462dd45d06c4591bf8ea139))
* return current benefit elections when a future one exists, and fail fast when the bridge stalls ([#244](https://github.com/chrischall/workday-mcp/issues/244)) ([3239259](https://github.com/chrischall/workday-mcp/commit/3239259d3992deed79e448b82fa98ca00612eff8))

## [1.10.1](https://github.com/chrischall/workday-mcp/compare/v1.10.0...v1.10.1) (2026-12-23)


### Bug Fixes

* **deps:** bump @chrischall/mcp-utils to 3.17.1 ([#235](https://github.com/chrischall/workday-mcp/issues/235)) ([250a9c4](https://github.com/chrischall/workday-mcp/commit/250a9c47ca217d721b8275c4966033c0e87d9f0c))
* **deps:** bump the MCP SDK to 2.6.0 ([#236](https://github.com/chrischall/workday-mcp/issues/236)) ([3b92957](https://github.com/chrischall/workday-mcp/commit/3b929578e0dafb2c26dc7faa4e8c73cd14f2094e))


### Documentation

* **readme:** say the ContextMint Bridge store listings aren't public yet ([#234](https://github.com/chrischall/workday-mcp/issues/234)) ([3542379](https://github.com/chrischall/workday-mcp/commit/3542379a772e94340c48cfedbf05db0bb9c1435b))
* **skills:** regenerate the setup section(s) of SKILL.md ([#230](https://github.com/chrischall/workday-mcp/issues/230)) ([6ed1ee8](https://github.com/chrischall/workday-mcp/commit/6ed1ee86d3b77805f721437e834575cb16c2e853))

## [1.10.0](https://github.com/chrischall/workday-mcp/compare/v1.9.1...v1.10.0) (2026-12-18)


### Features

* **absence:** read absence requests awaiting you, and approve, deny or send them back ([#227](https://github.com/chrischall/workday-mcp/issues/227)) ([5779f61](https://github.com/chrischall/workday-mcp/commit/5779f6103c7af2b675418a47a6612dbba07a8a84))


### Bug Fixes

* **absence:** approve from the live review page, whose Deny and Send Back popups hid its Approve button ([#229](https://github.com/chrischall/workday-mcp/issues/229)) ([38e5371](https://github.com/chrischall/workday-mcp/commit/38e5371fbdd27cb79aee789daf1488e55e1aacce))

## [1.9.1](https://github.com/chrischall/workday-mcp/compare/v1.9.0...v1.9.1) (2026-12-18)


### Bug Fixes

* adopt mcp-utils 3.13 shared kit (brief view, mint hints, bridge port) ([#222](https://github.com/chrischall/workday-mcp/issues/222)) ([df4f921](https://github.com/chrischall/workday-mcp/commit/df4f921e62396011dfb8d4950db0c04740abd0a5))
* **deps:** bump @chrischall/mcp-utils from 3.13 to 3.15 ([#226](https://github.com/chrischall/workday-mcp/issues/226)) ([53cb6d9](https://github.com/chrischall/workday-mcp/commit/53cb6d90dca4eaab369d59fcf07bcf15c5e7df7e))
* **deps:** Bump @modelcontextprotocol/server from 2.4.0 to 2.5.0 in the production-dependencies group across 1 directory ([#225](https://github.com/chrischall/workday-mcp/issues/225)) ([a965b19](https://github.com/chrischall/workday-mcp/commit/a965b190502f452d6ac6563002018ed4242223a2))
* **deps:** Bump the production-dependencies group with 2 updates ([#223](https://github.com/chrischall/workday-mcp/issues/223)) ([57188c4](https://github.com/chrischall/workday-mcp/commit/57188c4fbbee239c9742b5f747180369f12f195c))
* **deps:** Bump the security group across 1 directory with 2 updates ([#218](https://github.com/chrischall/workday-mcp/issues/218)) ([688e0f2](https://github.com/chrischall/workday-mcp/commit/688e0f2d03fba60deb7d2278c362c89e9dcf74c0))

## [1.9.0](https://github.com/chrischall/workday-mcp/compare/v1.8.0...v1.9.0) (2026-12-01)


### Features

* **review:** set manager-evaluation descriptors (save, with untested submit) ([#216](https://github.com/chrischall/workday-mcp/issues/216)) ([84222f1](https://github.com/chrischall/workday-mcp/commit/84222f1827cc9758b6634afbecf25e53287113f7))


### Bug Fixes

* **deps:** Bump @chrischall/mcp-utils ([#213](https://github.com/chrischall/workday-mcp/issues/213)) ([8ce0992](https://github.com/chrischall/workday-mcp/commit/8ce0992eee6642897e71a3929ec321a30b370a0a))
* **deps:** Bump @fetchproxy/server ([#210](https://github.com/chrischall/workday-mcp/issues/210)) ([6a4ff26](https://github.com/chrischall/workday-mcp/commit/6a4ff26a14e45f99292e6f10914af589a16da894))

## [1.8.0](https://github.com/chrischall/workday-mcp/compare/v1.7.0...v1.8.0) (2026-11-11)


### Features

* **feedback:** read and write Workday rich text as Markdown ([#208](https://github.com/chrischall/workday-mcp/issues/208)) ([714c103](https://github.com/chrischall/workday-mcp/commit/714c103ee20fb0ec849b236b005bcf1a66964f71))
* **feedback:** show who answered each feedback request, in one call ([#205](https://github.com/chrischall/workday-mcp/issues/205)) ([691366c](https://github.com/chrischall/workday-mcp/commit/691366c338991b10cae403b93a22316cb8598dda))

## [1.7.0](https://github.com/chrischall/workday-mcp/compare/v1.6.0...v1.7.0) (2026-11-11)


### Features

* **feedback:** find people from a partial name ([#203](https://github.com/chrischall/workday-mcp/issues/203)) ([ef3fb5e](https://github.com/chrischall/workday-mcp/commit/ef3fb5eb70f49d28e256d72e1fda59820b93939b))

## [1.6.0](https://github.com/chrischall/workday-mcp/compare/v1.5.0...v1.6.0) (2026-11-11)


### Features

* **feedback:** choose who sees feedback you give or request ([#198](https://github.com/chrischall/workday-mcp/issues/198)) ([50cc4eb](https://github.com/chrischall/workday-mcp/commit/50cc4ebe97f7f8d1ec63cb602de914e6a2c163fc))
* **feedback:** fill in a feedback template's blanks ([#200](https://github.com/chrischall/workday-mcp/issues/200)) ([b7c8c35](https://github.com/chrischall/workday-mcp/commit/b7c8c352d7487f70b33978cf0d92a5330139bc87))
* **feedback:** give and request feedback ([#197](https://github.com/chrischall/workday-mcp/issues/197)) ([29bcc98](https://github.com/chrischall/workday-mcp/commit/29bcc9817469a51c0ad8c46bdd3ef7c524406d9d))


### Bug Fixes

* **bridge:** wait longer for the browser extension on the first call ([#202](https://github.com/chrischall/workday-mcp/issues/202)) ([a680cd6](https://github.com/chrischall/workday-mcp/commit/a680cd6eae1114f1e70413e51b4e62edc9b0cc43))
* **feedback:** only count feedback dated today when verifying a give ([#201](https://github.com/chrischall/workday-mcp/issues/201)) ([32c0765](https://github.com/chrischall/workday-mcp/commit/32c0765b89cd8f30499e4a7d9ff5fb3169594f49))
* **feedback:** verify a sent feedback request by its questions ([#199](https://github.com/chrischall/workday-mcp/issues/199)) ([2e52ebc](https://github.com/chrischall/workday-mcp/commit/2e52ebc891eb75c541fcbefb2c841e4a547c98d7))
* **reports:** redact report prompt defaults before returning them ([#195](https://github.com/chrischall/workday-mcp/issues/195)) ([854aafa](https://github.com/chrischall/workday-mcp/commit/854aafa029bf7d5b9e6ddc728f41f4167290ba26))

## [1.5.0](https://github.com/chrischall/workday-mcp/compare/v1.4.0...v1.5.0) (2026-11-10)


### Features

* **reports:** run Workday reports and open dashboards ([#192](https://github.com/chrischall/workday-mcp/issues/192)) ([3f97b44](https://github.com/chrischall/workday-mcp/commit/3f97b4459eb75821e8c89a7c70302642bf406ea7))

## [1.4.0](https://github.com/chrischall/workday-mcp/compare/v1.3.0...v1.4.0) (2026-11-06)


### Features

* **benefits:** read and make benefit elections ([4f229e4](https://github.com/chrischall/workday-mcp/commit/4f229e4371580a94f4a336096834f760c9bdca02))

## [1.3.0](https://github.com/chrischall/workday-mcp/compare/v1.2.0...v1.3.0) (2026-11-04)


### Features

* context-group hints ([#181](https://github.com/chrischall/workday-mcp/issues/181)) ([6e7ccb9](https://github.com/chrischall/workday-mcp/commit/6e7ccb9322cc55ba15716e1e02c87acc654ccd31))


### Bug Fixes

* **brief:** align the brief view with the fleet contract ([#185](https://github.com/chrischall/workday-mcp/issues/185)) ([08c3fab](https://github.com/chrischall/workday-mcp/commit/08c3fab8788f104d138b3c7c766b583526901f9d))


### Documentation

* document workday_get_inbox's additive brief view; tidy review.ts imports ([#184](https://github.com/chrischall/workday-mcp/issues/184)) ([3ce5690](https://github.com/chrischall/workday-mcp/commit/3ce5690911122ae48bc4f95276ca4bf0b8a1a073))

## [1.2.0](https://github.com/chrischall/workday-mcp/compare/v1.1.11...v1.2.0) (2026-10-30)


### Features

* add inbox and my-requests tools, read goals and dashboards ([#177](https://github.com/chrischall/workday-mcp/issues/177)) ([3f45151](https://github.com/chrischall/workday-mcp/commit/3f45151ce2d8817d38bde911c8aaed66573fc76f))
* add team, review, feedback and request-form tools ([#175](https://github.com/chrischall/workday-mcp/issues/175)) ([686a9d0](https://github.com/chrischall/workday-mcp/commit/686a9d048489ad06d24238e9edd8c66c6a76cdaf))
* edit and submit open requests behind a confirm gate, add team snapshot ([#178](https://github.com/chrischall/workday-mcp/issues/178)) ([66b3cd1](https://github.com/chrischall/workday-mcp/commit/66b3cd191b870d62d8b6ef933ea41e7dd303fb3a))


### Bug Fixes

* **deps:** Bump @fetchproxy/server ([#173](https://github.com/chrischall/workday-mcp/issues/173)) ([ea2f7bd](https://github.com/chrischall/workday-mcp/commit/ea2f7bd2de83fb1ab97c2038d81479f264cfa3d5))
* **requests:** only accept a request that is one of your open inbox requests ([#180](https://github.com/chrischall/workday-mcp/issues/180)) ([bb4cac0](https://github.com/chrischall/workday-mcp/commit/bb4cac03f8703c67bb60025d69bcf6c06c28a699))

## [1.1.11](https://github.com/chrischall/workday-mcp/compare/v1.1.10...v1.1.11) (2026-10-29)


### Bug Fixes

* **deps:** Bump @chrischall/mcp-utils ([#170](https://github.com/chrischall/workday-mcp/issues/170)) ([a426b1c](https://github.com/chrischall/workday-mcp/commit/a426b1c5acee607ee7b0697e5447c88ddb69e5d0))
* **deps:** require @chrischall/mcp-utils 3.4.0 ([#171](https://github.com/chrischall/workday-mcp/issues/171)) ([5f684f3](https://github.com/chrischall/workday-mcp/commit/5f684f369fb0bfd2388b5f2a300d393654c65bbd))
* **deps:** require the MCP SDK ^2.4.0 that mcp-utils 3.4.0 peer-requires ([#172](https://github.com/chrischall/workday-mcp/issues/172)) ([82d3000](https://github.com/chrischall/workday-mcp/commit/82d3000b1c5daa19d99bd5174499d0753b42b6ee))


### Documentation

* **mint:** add sample prompts for the public catalog ([#167](https://github.com/chrischall/workday-mcp/issues/167)) ([5c867f6](https://github.com/chrischall/workday-mcp/commit/5c867f6c932739d634d28057e92d300d69bf81fe))

## [1.1.10](https://github.com/chrischall/workday-mcp/compare/v1.1.9...v1.1.10) (2026-10-17)


### Refactor

* **graphql:** check workday_graphql aliases with mcp-utils inspectGraphqlDocument ([#164](https://github.com/chrischall/workday-mcp/issues/164)) ([fd7fb9f](https://github.com/chrischall/workday-mcp/commit/fd7fb9f6323e02a96623b8037f7acda27590eabf))

## [1.1.9](https://github.com/chrischall/workday-mcp/compare/v1.1.8...v1.1.9) (2026-10-16)


### Bug Fixes

* **deps:** Bump the production-dependencies group with 3 updates ([#159](https://github.com/chrischall/workday-mcp/issues/159)) ([aca694a](https://github.com/chrischall/workday-mcp/commit/aca694a5b674ce6d6502ccab2524b9d2dd4bc27b))
* **graphql:** check workday_graphql documents with the shared read-only parser ([#161](https://github.com/chrischall/workday-mcp/issues/161)) ([ea3b18e](https://github.com/chrischall/workday-mcp/commit/ea3b18e226a6664ffdb233343e63469426c537a8))
* **plugin:** launch the published package so marketplace installs start ([#162](https://github.com/chrischall/workday-mcp/issues/162)) ([c46d9d8](https://github.com/chrischall/workday-mcp/commit/c46d9d8b0a7f21ffa00e28bae143412f844b8e38))

## [1.1.8](https://github.com/chrischall/workday-mcp/compare/v1.1.7...v1.1.8) (2026-10-09)


### Bug Fixes

* annotate tools truthfully and sync manifests with the served tools ([#155](https://github.com/chrischall/workday-mcp/issues/155)) ([f7892f6](https://github.com/chrischall/workday-mcp/commit/f7892f67430231d138b8a98f68c0734f5cf806d2))
* declare the plugin MCP config under the mcpServers key Claude Code reads ([#156](https://github.com/chrischall/workday-mcp/issues/156)) ([e231903](https://github.com/chrischall/workday-mcp/commit/e2319035ffa6da856d8aab75f51f9e2c8187fa73))
* **deps:** Bump @modelcontextprotocol/server ([#152](https://github.com/chrischall/workday-mcp/issues/152)) ([2532c24](https://github.com/chrischall/workday-mcp/commit/2532c247f8dc4df2b9c67720e10b08a3650bfecc))
* **deps:** update @chrischall/mcp-utils to 3.0.0 ([#154](https://github.com/chrischall/workday-mcp/issues/154)) ([2aa6459](https://github.com/chrischall/workday-mcp/commit/2aa64593bb8c2ba1deaf0a6c4cb2e11682884a85))
* resolve low-severity audit findings ([#148](https://github.com/chrischall/workday-mcp/issues/148)) ([dde6ec5](https://github.com/chrischall/workday-mcp/commit/dde6ec5746560e57d30b293f674ec5bdd12649e6))
* **security:** mark third-party Workday text as untrusted in read results ([#153](https://github.com/chrischall/workday-mcp/issues/153)) ([b3b1bf7](https://github.com/chrischall/workday-mcp/commit/b3b1bf79f9cce72a842692c49feaf8afbdc4ffc8))

## [1.1.7](https://github.com/chrischall/workday-mcp/compare/v1.1.6...v1.1.7) (2026-10-07)


### Bug Fixes

* **deps:** pick up mcp-utils 2.15.0 elicitation opt-out and fetchproxy 3.6.0 relay frame fixes ([#146](https://github.com/chrischall/workday-mcp/issues/146)) ([326d8f5](https://github.com/chrischall/workday-mcp/commit/326d8f58aa1c3b6b4bb5377474d7db2c1ed07307))

## [1.1.6](https://github.com/chrischall/workday-mcp/compare/v1.1.5...v1.1.6) (2026-10-05)


### Bug Fixes

* **deps:** require @chrischall/mcp-utils 2.14.0 and MCP SDK 2.3.0 ([#144](https://github.com/chrischall/workday-mcp/issues/144)) ([d011280](https://github.com/chrischall/workday-mcp/commit/d011280397465e8f7c22f834fa98307977be0fa6))

## [1.1.5](https://github.com/chrischall/workday-mcp/compare/v1.1.4...v1.1.5) (2026-10-03)


### Bug Fixes

* **deps:** bump @chrischall/mcp-utils to 2.12.0 ([#141](https://github.com/chrischall/workday-mcp/issues/141)) ([9757a79](https://github.com/chrischall/workday-mcp/commit/9757a797219b016f5a54575c13e1f062953558b8))
* **deps:** bump @chrischall/mcp-utils to 2.13.0 ([#143](https://github.com/chrischall/workday-mcp/issues/143)) ([3cd6fe7](https://github.com/chrischall/workday-mcp/commit/3cd6fe737b10632287fe648d41f1c4248cd6f476))
* **deps:** Bump the production-dependencies group with 2 updates ([#137](https://github.com/chrischall/workday-mcp/issues/137)) ([f540d8c](https://github.com/chrischall/workday-mcp/commit/f540d8ca98d40fd85c6737e7c0642c2bdbfb2af8))
* keep credentials and report edge_blocked on CDN/WAF blocks (mcp-utils 2.10.0) ([#140](https://github.com/chrischall/workday-mcp/issues/140)) ([3682f06](https://github.com/chrischall/workday-mcp/commit/3682f06dc6d3c69bd48a3f57f53da08c6fde0723))
* report CDN/WAF blocks as edge_blocked, not a rejected credential (mcp-utils 2.9.0) ([#139](https://github.com/chrischall/workday-mcp/issues/139)) ([6cb4792](https://github.com/chrischall/workday-mcp/commit/6cb47923e6d71f84275e8e474d7ca4ddc3a8df78))


### Documentation

* replace restated PR policy with the fleet-policy pointer ([#142](https://github.com/chrischall/workday-mcp/issues/142)) ([838138f](https://github.com/chrischall/workday-mcp/commit/838138f645cd6215530fa2c02d96efd4439c8697))

## [1.1.4](https://github.com/chrischall/workday-mcp/compare/v1.1.3...v1.1.4) (2026-09-27)


### Bug Fixes

* **deps:** move to [@fetchproxy](https://github.com/fetchproxy) 3.4 for ContextMint Bridge errors, capability subsets and managed pins ([#128](https://github.com/chrischall/workday-mcp/issues/128)) ([862d98a](https://github.com/chrischall/workday-mcp/commit/862d98ade3a62868749530d90b63d4ff1b6b3948))
* **deps:** move to @chrischall/mcp-utils 2.8 and [@fetchproxy](https://github.com/fetchproxy) 3.4.1 for clearer browser-bridge errors ([#133](https://github.com/chrischall/workday-mcp/issues/133)) ([e21399c](https://github.com/chrischall/workday-mcp/commit/e21399c6bdde3047610e6c20ee4f45ed87da2dca))
* **install:** state ContextMint Bridge provenance and checksum verification beside every install step ([#131](https://github.com/chrischall/workday-mcp/issues/131)) ([53cddcd](https://github.com/chrischall/workday-mcp/commit/53cddcdc963f8cb3c0f86376c373850991962295))


### Documentation

* **skills:** note in the workday-fpx skill that the Safari ContextMint app has no public download link ([#134](https://github.com/chrischall/workday-mcp/issues/134)) ([edc8cd9](https://github.com/chrischall/workday-mcp/commit/edc8cd931e3acfd08036bce549f735d0593d44e6))

## [1.1.3](https://github.com/chrischall/workday-mcp/compare/v1.1.2...v1.1.3) (2026-09-24)


### Bug Fixes

* **redact:** withhold driver's licence, visa and other identity-document numbers from raw reads ([#125](https://github.com/chrischall/workday-mcp/issues/125)) ([d4182d8](https://github.com/chrischall/workday-mcp/commit/d4182d8b966257adabc93e74c50055f35349dda2))

## [1.1.2](https://github.com/chrischall/workday-mcp/compare/v1.1.1...v1.1.2) (2026-09-23)


### Bug Fixes

* **security:** redact government and financial PII from typed and raw Workday reads ([#119](https://github.com/chrischall/workday-mcp/issues/119)) ([59921ed](https://github.com/chrischall/workday-mcp/commit/59921ed1d9fcbb141619d940a77c19909010f823))

## [1.1.1](https://github.com/chrischall/workday-mcp/compare/v1.1.0...v1.1.1) (2026-09-23)


### Bug Fixes

* **deps:** require zod ^4.6.5 to match @chrischall/mcp-utils 2.4.0 ([#117](https://github.com/chrischall/workday-mcp/issues/117)) ([0100681](https://github.com/chrischall/workday-mcp/commit/0100681894172e9755bf339464a53c3072c71432))
* **deps:** upgrade @chrischall/mcp-utils to 2.4.0 and @fetchproxy/* to 3.2.0 ([#115](https://github.com/chrischall/workday-mcp/issues/115)) ([48ccc80](https://github.com/chrischall/workday-mcp/commit/48ccc80a2892897977eee7f7cc13a9805c97de85))

## [1.1.0](https://github.com/chrischall/workday-mcp/compare/v1.0.0...v1.1.0) (2026-09-19)


### Features

* **deps:** take mcp-utils 1.0.0, so server/discover answers ([#112](https://github.com/chrischall/workday-mcp/issues/112)) ([b925715](https://github.com/chrischall/workday-mcp/commit/b925715605a677fbc46a7532473699fc3d99ac3c))

## [1.0.0](https://github.com/chrischall/workday-mcp/compare/v0.6.5...v1.0.0) (2026-09-18)


### ⚠ BREAKING CHANGES

* **mcp:** migrate server to SDK v2 ([#109](https://github.com/chrischall/workday-mcp/issues/109))

### Features

* **mcp:** migrate server to SDK v2 ([#109](https://github.com/chrischall/workday-mcp/issues/109)) ([857bff8](https://github.com/chrischall/workday-mcp/commit/857bff8f6b57e4a4ae7379c2ba4882e40187857e))


### Bug Fixes

* **deps:** Bump the production-dependencies group with 2 updates ([#107](https://github.com/chrischall/workday-mcp/issues/107)) ([d28d938](https://github.com/chrischall/workday-mcp/commit/d28d9383404a84da66ad59b4a477c740e2208998))

## [0.6.5](https://github.com/chrischall/workday-mcp/compare/v0.6.4...v0.6.5) (2026-09-15)


### Bug Fixes

* **deps:** @fetchproxy/server 3.0.1 — capped peer frames, logged load drops, atomic identity writes ([#103](https://github.com/chrischall/workday-mcp/issues/103)) ([59adf32](https://github.com/chrischall/workday-mcp/commit/59adf3292c952c59cf6bab0fcc840439d4512188))

## [0.6.4](https://github.com/chrischall/workday-mcp/compare/v0.6.3...v0.6.4) (2026-09-14)


### Bug Fixes

* **deps:** @fetchproxy/server 2.11.3, so the hosted extension pin persists ([#100](https://github.com/chrischall/workday-mcp/issues/100)) ([ebc8aed](https://github.com/chrischall/workday-mcp/commit/ebc8aed8c42f49d187afbba08433715fa1e0f297))
* **deps:** @fetchproxy/server 3.0.0 — protocol v4 (forward secrecy, AAD over the frame) ([#102](https://github.com/chrischall/workday-mcp/issues/102)) ([6553e69](https://github.com/chrischall/workday-mcp/commit/6553e69423578f121766724700753e6801876456))

## [0.6.3](https://github.com/chrischall/workday-mcp/compare/v0.6.2...v0.6.3) (2026-09-10)


### Bug Fixes

* **deps:** @fetchproxy/server 2.10.0 and @chrischall/mcp-utils 0.26.1 ([#97](https://github.com/chrischall/workday-mcp/issues/97)) ([0a67208](https://github.com/chrischall/workday-mcp/commit/0a67208f6783c38a38acb9891339194b9ddb938f))
* **deps:** take @fetchproxy/server 2.9.1 so a pairing prompt survives ([#95](https://github.com/chrischall/workday-mcp/issues/95)) ([4dffd21](https://github.com/chrischall/workday-mcp/commit/4dffd2137f607b8873dba8132a2925b7ea47ffac))

## [0.6.2](https://github.com/chrischall/workday-mcp/compare/v0.6.1...v0.6.2) (2026-09-09)


### Bug Fixes

* **deps:** require @fetchproxy/server ^2.7.0, the first that reads FETCHPROXY_IDENTITY_DIR ([#93](https://github.com/chrischall/workday-mcp/issues/93)) ([6e6e867](https://github.com/chrischall/workday-mcp/commit/6e6e8670cea5148680d9b4810272b92f11ea1cda))

## [0.6.1](https://github.com/chrischall/workday-mcp/compare/v0.6.0...v0.6.1) (2026-09-04)


### Documentation

* **skill:** document the `view` response-shape parameter ([#86](https://github.com/chrischall/workday-mcp/issues/86)) ([a923537](https://github.com/chrischall/workday-mcp/commit/a9235371f03c0179f91456dcf7ecd96475697de7))

## [0.6.0](https://github.com/chrischall/workday-mcp/compare/v0.5.0...v0.6.0) (2026-09-04)


### Features

* **tools:** compact by default — strip media URLs, and minify every response ([#79](https://github.com/chrischall/workday-mcp/issues/79)) ([06b3217](https://github.com/chrischall/workday-mcp/commit/06b3217a3f78b4eaabc419efdcb6346903dc640d))


### Bug Fixes

* **build:** restore the literal em dash in the package description ([#81](https://github.com/chrischall/workday-mcp/issues/81)) ([c861cbb](https://github.com/chrischall/workday-mcp/commit/c861cbb35e75751c9768d0ee9414cfdfe0fab009))
* **deps:** pick up @chrischall/mcp-utils 0.23.1 ([#82](https://github.com/chrischall/workday-mcp/issues/82)) ([5184fd4](https://github.com/chrischall/workday-mcp/commit/5184fd4f54ea07f646fd26911d43bce411785333))
* **deps:** pick up @chrischall/mcp-utils 0.23.2 ([#84](https://github.com/chrischall/workday-mcp/issues/84)) ([1dce9b2](https://github.com/chrischall/workday-mcp/commit/1dce9b20385f9c1e627142391fceb6cd0d8ce658))
* **mcp:** drop the dead minifiedResult import and correct its docblock ([#85](https://github.com/chrischall/workday-mcp/issues/85)) ([126f849](https://github.com/chrischall/workday-mcp/commit/126f849892e4b9285544b14ffa640d53db62f294))


### Documentation

* **mint:** declare WORKDAY_DEBUG in mint.yaml ([#69](https://github.com/chrischall/workday-mcp/issues/69)) ([cc77f5b](https://github.com/chrischall/workday-mcp/commit/cc77f5b0c181bacee735b04a2419c101c38c8195))

## [0.5.0](https://github.com/chrischall/workday-mcp/compare/v0.4.1...v0.5.0) (2026-08-29)


### Features

* **deps:** take @fetchproxy/server 2.2.0 so the concentrator can bind its sandbox address ([#62](https://github.com/chrischall/workday-mcp/issues/62)) ([09bd97a](https://github.com/chrischall/workday-mcp/commit/09bd97ae8a17f0260c16bee09b9df1573c31d2e9))

## [0.4.1](https://github.com/chrischall/workday-mcp/compare/v0.4.0...v0.4.1) (2026-08-28)


### Bug Fixes

* **egress:** declare every host the server dials in mint.yaml ([#60](https://github.com/chrischall/workday-mcp/issues/60)) ([5e74aa0](https://github.com/chrischall/workday-mcp/commit/5e74aa0858f300b1eaf3f2b1d9ca17205fef287e))

## [0.4.0](https://github.com/chrischall/workday-mcp/compare/v0.3.2...v0.4.0) (2026-08-19)


### Features

* add org chart, worker profile, and app-hub reads to the read-only API ([#45](https://github.com/chrischall/workday-mcp/issues/45)) ([a7e5cc1](https://github.com/chrischall/workday-mcp/commit/a7e5cc16ad3dfe51434f8cc1c75e71985d55d33b))


### Bug Fixes

* refuse GraphQL documents whose definition boundaries cannot be tracked ([#48](https://github.com/chrischall/workday-mcp/issues/48)) ([06453f5](https://github.com/chrischall/workday-mcp/commit/06453f550eb1a80491ee29db8b48b5f2b1a6ec6f))


### Documentation

* correct the stale SDL claim in the read-only guard comment ([#50](https://github.com/chrischall/workday-mcp/issues/50)) ([9759c24](https://github.com/chrischall/workday-mcp/commit/9759c24a8a89b1212a7c379a937843fd5163f69e)), closes [#49](https://github.com/chrischall/workday-mcp/issues/49)

## [0.3.2](https://github.com/chrischall/workday-mcp/compare/v0.3.1...v0.3.2) (2026-08-06)


### Bug Fixes

* **deps:** move to @fetchproxy/server 2.0.0 for the v3 handshake ([#39](https://github.com/chrischall/workday-mcp/issues/39)) ([44eb133](https://github.com/chrischall/workday-mcp/commit/44eb133a7beb1ddaceaa70e8b8c93c022b7d699f))

## [0.3.1](https://github.com/chrischall/workday-mcp/compare/v0.3.0...v0.3.1) (2026-07-30)


### Bug Fixes

* **deps:** bump @fetchproxy/* to 1.7.0 and @chrischall/mcp-utils to 0.14.0 ([#31](https://github.com/chrischall/workday-mcp/issues/31)) ([0161fd2](https://github.com/chrischall/workday-mcp/commit/0161fd2fbcc8d48ada76735ebb5b15d9ac004e3b))

## [0.3.0](https://github.com/chrischall/workday-mcp/compare/v0.2.1...v0.3.0) (2026-07-13)


### Features

* **skill:** add workday fpx access skill ([#18](https://github.com/chrischall/workday-mcp/issues/18)) ([fdaf250](https://github.com/chrischall/workday-mcp/commit/fdaf250a7393b7b0d33da2528adc274837a32cec))


### Bug Fixes

* **skill:** restrict list-card drill-in jq to navigational columns ([#22](https://github.com/chrischall/workday-mcp/issues/22)) ([5ee48fa](https://github.com/chrischall/workday-mcp/commit/5ee48fa5528a0912107783676fafb16b405734d9)), closes [#19](https://github.com/chrischall/workday-mcp/issues/19)


### Refactor

* **skill:** move root SKILL.md into skills/, point plugin.json at ./skills/ ([#21](https://github.com/chrischall/workday-mcp/issues/21)) ([e748d3d](https://github.com/chrischall/workday-mcp/commit/e748d3db4cbcd0393e178ad3f509d88f91480050))

## [0.2.1](https://github.com/chrischall/workday-mcp/compare/v0.2.0...v0.2.1) (2026-07-07)


### Bug Fixes

* bump @chrischall/mcp-utils to 0.12.0 ([#13](https://github.com/chrischall/workday-mcp/issues/13)) ([bd423a8](https://github.com/chrischall/workday-mcp/commit/bd423a8835483d3b2a8a05765104b3e0bf628bfd))


### Refactor

* adopt registerBridgeHealthcheckTool hooks + shared error/util helpers ([#9](https://github.com/chrischall/workday-mcp/issues/9)) ([5703896](https://github.com/chrischall/workday-mcp/commit/5703896c5cd361aae3217097d89de62d3d250cde))


### Documentation

* document first-party dependency-bump label exception ([#14](https://github.com/chrischall/workday-mcp/issues/14)) ([bd48620](https://github.com/chrischall/workday-mcp/commit/bd486203deb23618b348a37447b0090718eb9c0c))

## [0.2.0](https://github.com/chrischall/workday-mcp/compare/v0.1.0...v0.2.0) (2026-06-19)


### Features

* add workday_get_apps discovery + generalize the parser ([#3](https://github.com/chrischall/workday-mcp/issues/3)) ([105c0d3](https://github.com/chrischall/workday-mcp/commit/105c0d3cfafee4b51f86e60bfbe7e3604d20fd0c))
* read-only Workday MCP via fetchproxy ([e2c4bd6](https://github.com/chrischall/workday-mcp/commit/e2c4bd6a573d6d8e4e095c39625d9511f7d93126))


### Bug Fixes

* align parseApps taskId guard to truthiness ([#5](https://github.com/chrischall/workday-mcp/issues/5)) ([431000c](https://github.com/chrischall/workday-mcp/commit/431000c943fc40f087e99a166fcd634f73996525)), closes [#4](https://github.com/chrischall/workday-mcp/issues/4)
