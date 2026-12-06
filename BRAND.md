# BRAND.md — Lake Fot Brand Identity & 3D Spatial Engineering Standard

> **Creative North Star:** *"Mộc & Ánh Sáng Cao Nguyên" (Botanical Spatial Sanctuary)*
> Soft mist, sculpted highland stone, warm twilight ceramic, and unhurried motion — inspired by Lâm Đồng highland pine forests and modern spatial web studios (Igloo Inc., Max Milkin, Lusion).

---

## 1. Brand Essence & Aesthetic Principles

| Dimension | Brand Commitment | Anti-Pattern (Strictly Avoid) |
| :--- | :--- | :--- |
| **Tone & Mood** | Calm, organic, tactile, unhurried, welcoming | Neon-cyberpunk, blinding saturated glows, arcade UI |
| **Color Discipline** | Restrained mineral neutrals + 1 muted botanical jade accent (`<= 10%` UI area) + 1 warm stone/amber highlight | Multi-color rainbow pills, hot magenta/electric blue buttons clashing with green |
| **Motion Language** | Fluid exponential deceleration (`cubic-bezier(0.22, 1, 0.36, 1)`), subtle continuous parallax | Elastic/bounce overshoots (`cubic-bezier(0.34, 1.56, 0.64, 1)`), blinking dots, flash/shockwaves |
| **Typography** | Expressive `Bricolage Grotesque` headings in solid ink + native Vietnamese `Be Vietnam Pro` body (`1.55`–`1.65` line-height) + `JetBrains Mono` strictly for data/readouts | Rainbow `gradient-text` fills on headings, overused generic fonts, monospace used as fake-tech costume |
| **Depth & Surfaces** | Soft frosted glass with hairline mineral borders and neutral directional elevation shadows | Zero-offset colored neon halos (`0 0 24px #22c55e`) |

---

## 2. Canonical Brand Color System

### Dark Theme — *Forest Obsidian* (Default)
| Token Role | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--bg-primary` | `#0b100d` | Deep warm forest-charcoal canvas |
| `--bg-secondary` | `#121a15` | Secondary containers, modal shells |
| `--bg-surface` | `rgba(18, 26, 21, 0.76)` | Frosted glass cards & drawers |
| `--text-primary` | `#eef2ef` | Primary headings & readable copy |
| `--text-secondary` | `#9db0a4` | Body copy, subtitles, secondary nav |
| `--text-muted` | `#6c7e73` | Captions, metadata, Z-depth readout |
| `--accent-primary` | `#63b088` | Muted botanical sage — primary CTAs, active tabs |
| `--accent-secondary` | `#8bc4a7` | Celadon mist — subtle hover text, soft borders |
| `--accent-warm` | `#cfa16e` | Warm highland amber-gold — monogram `LF`, Act 06 Twilight warmth |
| `--border-subtle` | `rgba(157, 176, 164, 0.14)` | Hairline borders across cards & pills |
| `--border-hover` | `rgba(139, 196, 167, 0.36)` | Interactive hover borders |

### Light Theme — *Mist Celadon*
| Token Role | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--bg-primary` | `#f3f6f4` | Soft mineral mist canvas |
| `--bg-secondary` | `#e7eeea` | Subtle tonal separation |
| `--bg-surface` | `rgba(255, 255, 255, 0.86)` | Clean translucent surface cards |
| `--text-primary` | `#15221b` | Deep forest ink |
| `--text-secondary` | `#475a4f` | Readable secondary text |
| `--text-muted` | `#718579` | Supporting labels |
| `--accent-primary` | `#2f7a58` | Muted forest jade — crisp `>= 4.5:1` contrast with white text |
| `--accent-secondary` | `#4a9372` | Soft sage hover/focus |
| `--accent-warm` | `#a4723d` | Warm bronze-amber — `LF` monogram & Act 06 accents |

### Seasonal Bonsai Accents (Softened Botanical Palette — Act 05 Only)
- **Spring (Xuân):** `#e5a4ba` / `#f0c4d4` (dusty cherry blossom)
- **Summer (Hạ):** `#5ea37e` / `#85bfa0` (soft botanical moss & mist)
- **Autumn (Thu):** `#cc8552` / `#dca46f` (warm terracotta maple)
- **Winter (Đông):** `#8cb8cf` / `#bfd9e6` (soft glacial frost)

---

## 3. Unified 3D Spatial & Technical Specification (`js/world-3d.js`)

Every Act (`01` through `06`) MUST obey these physical & rendering constants so the entire 3D journey feels shot in **one unified camera, lens, studio light, and material world**:

| Parameter | Standard Value | Rationale |
| :--- | :--- | :--- |
| **Unit Scale** | `1 Three.js unit = 1 meter` | Consistent physical proportions across Peak, Monoliths, Bonsai, Cup |
| **Perspective Camera** | `fov: 45°` desktop (`clamp(45°, 58°)` portrait), `near: 0.5`, `far: 220` | Natural architectural lens with high depth-buffer precision |
| **Tone Mapping** | `THREE.ACESFilmicToneMapping`, `exposure: 0.98` (Dark) / `1.02` (Light) | Filmic highlight roll-off without clipped neon saturation |
| **Environment IBL** | Procedural studio softbox `PMREM` (`scene.environment`), `environmentIntensity: 0.65` (Dark) / `0.85` (Light) | Prevents dead black shadows; unifies reflections across ceramic, stone & satin metal |
| **Global Light Rig** | `HemisphereLight` + Key `DirectionalLight` (`[18, 28, 22]`) + Rim `DirectionalLight` (`[-18, 12, -20]`) | Cohesive 3-point soft lighting across all 6 Acts |
| **Local Act Lights** | `PointLight` with physical `decay: 2` | Physically consistent inverse-square falloff |
| **Bloom Pipeline** | `UnrealBloomPass`: `threshold: 0.90` (Dark) / `0.96` (Light), `strength: 0.16` (Balanced) / `0.22` (Ultra), `radius: 0.45` | Soft halation strictly on highlights (`> 0.90`), zero washed-out haze |
| **PBR Material Tiers** | 1. **Botanical Matte** (`roughness: 0.68–0.86`, `metalness: 0.04–0.10`)<br>2. **Glazed Ceramic / Stone** (`roughness: 0.28–0.44`, `metalness: 0.12–0.22`)<br>3. **Brushed Satin Frame** (`roughness: 0.30–0.38`, `metalness: 0.55–0.65`, `emissiveIntensity <= 0.35`) | Eliminates plastic mirrors and pitch-black matte blobs |
| **Damping & Motion** | `1 - Math.exp(-k * dt)` (`k = 5..8` for camera/focus, `dt <= 0.05s`) | Refresh-rate independent, zero 1-frame target snaps |
| **Particle Craft** | Soft procedural radial/petal `CanvasTexture` (`alphaTest: 0.04`) on GPU `InstancedMesh` | No sharp un-textured rectangle confetti |
