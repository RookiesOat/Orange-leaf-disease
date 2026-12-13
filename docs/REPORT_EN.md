<!-- cover -->
# SomDee: A Mobile Web Application for Orange Leaf and Fruit Disease Detection with In-Browser Artificial Intelligence

Computer Project Work Competition (Lower Secondary: Matthayom 1–3)

17th Northern English-Medium-Instruction Programmes Open House 2026

Student 1: [Fill in: Student 1 Full Name & Grade]

Student 2: [Fill in: Student 2 Full Name & Grade]

Student 3: [Fill in: Student 3 Full Name & Grade]

Advisor 1: Mr. Kunakorn Imneay

Advisor 2: [Fill in: Advisor 2 Full Name]

Watcharawittaya School, Secondary Educational Service Area Office Kamphaeng Phet

# Abstract

The SomDee project aims to develop a web application that helps farmers diagnose orange leaf and fruit diseases instantly with a mobile phone camera, without installing an app from a store and without sending images to a server. We trained a MobileNetV2 (96×96, 0.35) image classification model on the Edge Impulse platform to recognise 11 classes, then ran the float32 model, exported as WebAssembly, directly in the phone's browser (Edge AI). The system is built with Next.js and TypeScript and stores disease information, treatments and scan history in a PostgreSQL database. It supports three user levels (Guest, Member and Admin) and two languages (Thai and English).

To reduce wrong diagnoses when the camera points at something that is not citrus, we designed an image "Gatekeeper" that checks leaf and fruit colours in the HSV colour space before an image reaches the model, together with a Confidence Threshold that the administrator can adjust. The float32 model reached 99.5% accuracy on the validation set, while the int8 model reached only 76.6%, so we chose float32, which reached 99.21% accuracy on a test set of 761 images. Classifying one image in the browser took about 18–28 ms on the development computer and 14–27 ms on smartphones. The Gatekeeper rejected images of faces, skin and walls before they reached the model, while citrus leaves and fruits were still diagnosed normally. In a field test with 500 real samples, 93.6% of the diagnoses matched the orchard owner, and 30 users rated their satisfaction at the highest level (mean 4.68 out of 5.00).

Keywords: citrus disease, Edge AI, WebAssembly, image classification, mobile web application

# Acknowledgements

The project "SomDee: A Mobile Web Application for Orange Leaf and Fruit Disease Detection with In-Browser Artificial Intelligence" was completed with the kind support of many people. We are deeply grateful to our advisors, Mr. Kunakorn Imneay and [Fill in: Advisor 2 Full Name], for their guidance, careful review and correction of our work throughout the project.

We thank the director and administrators of Watcharawittaya School for providing the place, equipment and the opportunity to join this competition, and our parents for their encouragement and financial support. We sincerely thank Mr. Sarawut Nitirotsukon, owner of Boonsong Orange Orchard, Ban Mai Suk Somboon, Mae Lat Subdistrict, Khlong Khlung District, Kamphaeng Phet Province, for sharing his knowledge of citrus diseases, providing information and allowing us to test the system in his orchard. We also thank our friends and everyone who tested the system and gave suggestions.

We hope that this project will be useful to orange growers and everyone who is interested.

The Project Team

# Table of Contents

[TOC]

# Chapter 1 Introduction

## 1.1 Background and Significance

Citrus plants such as tangerines, pomelos and limes are important fruit crops grown throughout Thailand, but they often suffer from diseases on both leaves and fruits. Two diseases are especially serious. **Citrus canker**, caused by the bacterium *Xanthomonas citri* subsp. *citri*, produces raised, rough lesions on leaves, twigs and fruits. It is a quarantine pest of the European Union, so pomelo orchards that export to the EU must be certified free of canker (Kositcharoenkul et al., 2017). **Citrus greening**, or Huanglongbing (HLB), is caused by the bacterium *Candidatus* Liberibacter asiaticus and spread by the Asian citrus psyllid. It turns leaves blotchy yellow, weakens the tree and still has no cure, making it one of the most destructive citrus diseases (Dou et al., 2023).

Powdery mildew, shot hole, black spot on the fruit and fruit rot are also found. If they are detected late, they spread and damage the harvest. Diagnosing them by eye requires experience, because the early symptoms of many diseases look alike. New growers find it hard to tell the diseases apart, and an expert is not always in the orchard.

Most AI systems for plant disease detection send images to a server. This needs a fast internet connection and server costs, and the images must leave the user's device. We were therefore interested in **Edge AI**, where the user's own phone processes the image through a web browser that everyone already has, so that diseases can be diagnosed quickly, cheaply and practically in the orchard.

## 1.2 Objectives

1. To develop a web application that diagnoses 11 classes of orange leaf and fruit conditions from a phone camera, with all image processing done in the user's browser.
2. To show the symptoms and treatment of each disease in Thai and English.
3. To reduce wrong diagnoses of non-citrus images with an image Gatekeeper and a Confidence Threshold.
4. To let members save their scan history, and let administrators monitor statistics and adjust the system's thresholds.

## 1.3 Scope of the Project

1. The model classifies 11 classes: 7 disease classes (`Powdery_Mildew`, `Shot_Hole`, `blackspotted_orange`, `canker_leaf`, `canker_orange`, `citrus_yellow_leaf`, `rotten_orange`), 3 healthy classes (`fresh_orange`, `green_orange`, `healthy_leaf`) and 1 unknown class (`unknows`). Details are in Appendix B.
2. Images come from the phone's live camera or from a photo taken or chosen on the device. Each image is cropped to a centre square and resized to 96×96 pixels before it enters the model.
3. The system runs in Chrome on Android and Safari on iOS. It is designed mobile-first and can be added to the home screen like an app (PWA).
4. There are three user levels: Guest, Member (User) and Admin.
5. Scanned images are not stored; only diagnosis results are saved. Offline use is not yet supported.

## 1.4 Expected Benefits

1. **For farmers and communities:** an instant first diagnosis in the orchard, suitable treatment advice and less damage from late treatment.
2. **For students and schools:** a learning resource on plant diseases, AI and web development that integrates science, agriculture, computing and English.
3. **For the developers:** practice in computational thinking, model training, database design and real-world system testing.
4. **For society:** images never leave the user's device, which protects privacy and reduces server costs.

## 1.5 Definitions

- **Edge AI:** running an AI model on the user's own device, such as a phone, instead of sending data to a server.
- **Confidence:** a probability from 0 to 1 that the model gives to each class; the class with the highest value is the prediction.
- **Confidence Threshold:** the lowest confidence at which the system will show a diagnosis.
- **Gatekeeper:** a pre-screening step that checks an image before it reaches the model, to reject images that are not citrus leaves or fruits.

# Chapter 2 Related Theories and Research

## 2.1 Orange Leaf and Fruit Diseases Studied

This project covers seven common groups of diseases and symptoms: powdery mildew (white powder on young leaves), shot hole (round spots that fall out as holes), black spot on the fruit, citrus canker on leaves and fruits (raised, rough lesions with a yellow halo, caused by *Xanthomonas citri*), yellow leaf or greening, and rotten fruit. Citrus canker can be confirmed in the laboratory with real-time PCR, which the Department of Agriculture uses to certify canker-free pomelo orchards for export (Kositcharoenkul et al., 2017). Because this method needs a laboratory and experts, our system is only a first screening tool based on visible symptoms and does not replace laboratory confirmation. The symptoms and treatments of every class are stored in the system's database in Thai and English, with advice from Mr. Sarawut Nitirotsukon, owner of Boonsong Orange Orchard, Ban Mai Suk Somboon, Mae Lat Subdistrict, Khlong Khlung District, Kamphaeng Phet Province.

## 2.2 Artificial Intelligence and Image Classification with Neural Networks

Image classification means letting a computer decide what kind of object an image shows. It uses a Convolutional Neural Network (CNN) that learns patterns from many example images. **MobileNetV2** is a CNN architecture designed to be small and light enough for mobile devices (Sandler et al., 2018). **Transfer learning** continues training a model that has already learned from general images on our own data, so it needs fewer training images and trains faster.

## 2.3 Edge Impulse and WebAssembly

**Edge Impulse** is an online platform for collecting data and for training, testing and exporting models to edge devices (Edge Impulse, 2026). We exported our model as **WebAssembly (WASM)**, a file format that browsers run at close to native speed (W3C, 2019), and chose the **SIMD** build, which processes several values with one instruction and suits neural network calculations.

## 2.4 The HSV Colour Space

Digital images store colour as RGB (red, green, blue). The **HSV** colour space separates colour into three values: Hue (the colour itself, measured as an angle of 0–360° on the colour wheel, for example red at 0°, orange at about 30°, yellow at about 60° and green at about 120°), Saturation (how vivid the colour is, 0–100%; low values are pale or grey) and Value (brightness, 0–100%; low values are dark). This makes it easier to decide whether a pixel is "leaf green" or "orange", even when the light changes a little. We used this idea to build the Gatekeeper in Chapter 3.

## 2.5 Web Technologies Used

- **Progressive Web App (PWA):** a website that can be added to the home screen and opened full screen like an app, without an app store.
- **Next.js and React:** a web framework that keeps the web pages and the API in one project (Vercel, 2026).
- **PostgreSQL and Prisma:** a relational database and a type-safe database toolkit.
- **JWT (JSON Web Token):** a signed digital pass used to keep users logged in (Jones et al., 2015).
- **MediaDevices.getUserMedia():** the browser function that opens the camera; it only works on secure (HTTPS) pages (MDN Web Docs, 2026).

## 2.6 Related Research

1. **Mohanty, Hughes and Salathé (2016)** trained CNNs on 54,306 leaf images from the PlantVillage dataset to recognise 14 crop species and 26 diseases, reaching 99.35% accuracy on a held-out test set, and suggested that this approach could lead to disease diagnosis on smartphones. However, the images were taken under controlled conditions with plain backgrounds.
2. **Dou et al. (2023)** combined MobileNetV2 with an attention module (CBAM) and transfer learning to classify the severity of citrus greening from 751 leaf images, augmented to 6,008, and reached 98.75% accuracy. This shows that a small model such as MobileNetV2 can classify citrus leaf diseases accurately.
3. **da Silva et al. (2023)** used mobile edge AI to detect diseases in citrus orchards and map where they occur, showing that on-device processing in the orchard is practical.

SomDee builds on these studies. Like Dou et al., it uses a small MobileNetV2 model, and like da Silva et al., it processes images on the device. The difference is that SomDee runs the model with WebAssembly **directly in the phone's browser**, so users install nothing and images never leave the device. It covers 11 leaf and fruit classes and adds a Gatekeeper that rejects non-citrus images, which reduces the problem of a model trained on controlled images always being forced to predict a disease. Table 2.1 summarises the comparison.

**Table 2.1** Comparison of related research with this project

| Study | Data | Processing | What this project adds |
|---|---|---|---|
| Mohanty et al. (2016) | Leaves of 14 crops, 26 diseases | Computer / server | Citrus only, leaves and fruits, runs on a phone |
| Dou et al. (2023) | Citrus greening leaves, 3 stages | Computer | 11 classes, usable at once in a browser |
| da Silva et al. (2023) | Citrus orchard diseases | Mobile device | No app to install, image Gatekeeper |

# Chapter 3 Methodology

## 3.1 Project Procedure

We followed a six-step development process, shown in Table 3.1.

**Table 3.1** Project steps and timeline

| Step | Activities | Period |
|---|---|---|
| 1. Problem study | Survey citrus disease problems; study Edge AI and web technologies | October 1–10, 2026 |
| 2. Image collection | Take and collect leaf and fruit images for 11 classes and label them | October 11–25, 2026 |
| 3. Model training | Design the impulse, then train, test and export the model in Edge Impulse | October 26 – November 5, 2026 |
| 4. System design | Design screens, database, user roles and the Gatekeeper | November 6–15, 2026 |
| 5. Development | Program the web app; connect the model, database and two languages | November 16 – December 5, 2026 |
| 6. Testing and improvement | Test accuracy, speed, security and field use; tune thresholds | December 6–31, 2026 |

## 3.2 Tools

**Table 3.2** Tools and technologies

| Type | Tool (version) |
|---|---|
| Model training | Edge Impulse Studio (WebAssembly Browser SIMD export, float32) |
| Web application | Next.js 16.5.1, React 19.3.1, TypeScript 5.9 |
| User interface | Tailwind CSS 4.3.3, lucide-react icons |
| Database | PostgreSQL, Prisma ORM 7.10.1 |
| Security | jose 6.3.1 (JWT), bcryptjs 3.0.3 (password hashing) |
| Server | Windows Server, Node.js 20.19 or later, PM2 (port 3344) |
| Test devices | Apple iPhone 18 Pro Max (iOS 27 / Safari), Samsung Galaxy S26 Ultra (Android 16 / Chrome) |

## 3.3 Data Collection and Model Training

### 3.3.1 Image Dataset

We collected leaf and fruit images for all 11 classes, uploaded them to Edge Impulse and split them into a training set and a test set, as shown in Table 3.3. The `unknows` class contains images that are not citrus leaves or fruits, to teach the model what unrelated images look like.

**Table 3.3** Number of images in the dataset

| Item | Amount |
|---|---|
| Total images | 3,792 images (Train / Test split = 80% / 20%) |
| Training set | 3,031 images (79.93%) |
| Test set | 761 images (20.07%) |
| Data source | Field photography and a curated citrus leaf/fruit image dataset managed in Edge Impulse Studio (Project ID: 1082856) |

![Edge Impulse Data acquisition page](images/processed/data-acquisition.png "h=7.5")

**Figure 3.1** The image dataset in Edge Impulse (3,792 images: 3,031 for training and 761 for testing)

### 3.3.2 Model Design and Settings

We designed the impulse to take 96×96-pixel RGB images and used transfer learning with MobileNetV2, using the settings in Table 3.4.

**Table 3.4** Model architecture and training settings

| Item | Value |
|---|---|
| Architecture | MobileNetV2 96×96 0.35 |
| Final layer | 16 neurons, 0.1 dropout |
| Input layer | 27,648 features (96 × 96 × 3 RGB channels) |
| Output layer | 11 classes |
| Number of training cycles | 20 |
| Learning rate | 0.0005 |
| Training processor | CPU |
| Data augmentation | Off |

![Edge Impulse Neural Network settings page](images/processed/nn-settings.png "h=5")

**Figure 3.2** The Neural Network settings page for model training in Edge Impulse

After training, we exported the model as WebAssembly in two versions: float32 (full precision) and int8 (quantized, smaller and faster but less precise). The two versions are compared in Chapter 4.

## 3.4 System Design

### 3.4.1 System Architecture

The system has three parts, shown in Figure 3.3: (1) the user's phone, which opens the camera, screens the image and runs the WASM model itself; (2) the Next.js server, which provides disease information, saves history and checks user permissions; and (3) the PostgreSQL database, which keeps the system's tables in the `orange_leaf` schema, separate from another application that shares the same database. Camera images are never sent to the server. When a result is saved, only the class name, the confidence, the top three results and a note are sent.

<!-- diagram: report-arch-en h=6.5 -->
```mermaid
flowchart TB
  subgraph Phone["User's phone (Chrome / Safari)"]
    direction LR
    CAM["Camera /<br/>photo"] --> GATE["HSV<br/>Gatekeeper"] --> WASM["WASM model<br/>96x96"] --> UI["Result screen<br/>TH/EN"]
  end
  subgraph Server["Next.js server (Windows Server + PM2)"]
    direction LR
    API["API +<br/>JWT check"] --> DB[("PostgreSQL<br/>schema orange_leaf")]
  end
  Phone -- "Disease info / saved results (no images)" --> Server
```

**Figure 3.3** System architecture of SomDee

### 3.4.2 Diagnosis Process

When the user taps scan, the system works as shown in Figure 3.4: crop a centre square → check for faces (if the browser supports it) → check for leaf and fruit colours → resize to 96×96 and convert to numbers for the model → compare the result with the Confidence Threshold. If the image passes, the disease name, symptoms and treatment are shown. If not, only a warning card is shown, never a treatment that could be wrong.

<!-- diagram: report-pipeline-en h=8.5 -->
```mermaid
flowchart TB
  subgraph R1["Steps 1–2: image Gatekeeper (before the model)"]
    direction LR
    A["Open camera /<br/>choose photo"] --> B["Crop the<br/>centre square"] --> C{{"1. Face check<br/>found → warning card"}} -- "none" --> D{{"2. Leaf green + orange ≥ 12%<br/>below → warning card"}}
  end
  subgraph R2["Step 3: model and Confidence Threshold"]
    direction LR
    E["Resize to 96x96<br/>run WASM model"] --> F{{"3. Confidence ≥ threshold and<br/>unknows < ceiling<br/>fail → warning card"}} -- "pass" --> G["Show disease name<br/>symptoms, treatment"]
  end
  R1 -- "pass" --> R2
```

**Figure 3.4** Image pre-screening and diagnosis pipeline

### 3.4.3 Gatekeeper and Confidence Threshold

An image classification model is always forced to choose one of its classes, even when the image is not citrus. In early tests, a photo of a human face was classified as citrus canker on fruit with 81.5% confidence. We therefore added the two layers of checks in Table 3.5.

**Table 3.5** Gatekeeper and Confidence Threshold criteria (defaults)

| Check | Condition |
|---|---|
| Face check | Browser FaceDetector (if available); a face means no diagnosis |
| Leaf green | Hue 60–165°, Saturation ≥ 18%, Value ≥ 15% |
| Fruit orange / yellow | Hue 18–58°, Saturation ≥ 60%, Value ≥ 45% |
| Minimum colour share | Green + orange pixels must be at least 12% of the 96×96 image |
| Top-1 confidence | At least 85% (admin can set 50–95%) |
| `unknows` score | Below 5% (admin can set 1–30%) |

The 12% colour share is deliberately low so that leaves with powdery mildew (white patches) and yellow leaves still pass. On the **AI Settings** tab, the administrator can choose one of three strictness levels, **Flexible** (70% / 15%), **Standard** (85% / 5%) or **Strict** (90% / 3%), and can switch the **Color Gatekeeper** on or off.

### 3.4.4 User Levels and Database

**Table 3.6** Permissions of each user level

| Feature | Guest | Member | Admin |
|---|:-:|:-:|:-:|
| Scan and read treatments, disease library | ✓ | ✓ | ✓ |
| Save results, view own history and statistics | – | ✓ | ✓ |
| View all scans, export CSV, manage users | – | – | ✓ |
| Adjust the system-wide AI thresholds | – | – | ✓ |

The database has four tables: `User`, `Disease` (11 classes in two languages), `ScanHistory` and `AppSettings` (the system's AI thresholds). The entity-relationship diagram and data dictionary are in Appendix A. Passwords are stored as one-way hashes (bcrypt), and every permission is checked on the server.

## 3.5 Making the System Work on Real Phones

1. **Flexible back camera:** the back camera is requested as "ideal", so phones with one camera still work, and a **Switch camera** button toggles between the front and back cameras.
2. **No full-screen video on iOS:** the video element uses all three settings `autoPlay playsInline muted`.
3. **No overheating:** the model does not run on every frame. There are two modes: **Tap to scan** (default) and **Auto scan**, which waits 1.2 seconds after each result before the next scan.
4. **Memory released every time:** WASM memory is freed after every run so that Safari on iPhone does not close the tab.
5. **Always an alternative:** if the live camera cannot open, the user can still use **Photo / Upload**.

## 3.6 Testing Methods

1. **Model accuracy:** Edge Impulse results on the validation and test sets, comparing float32 with int8.
2. **Gatekeeper:** images that must be rejected (faces, skin, walls) and images that must pass (green, powdery-mildew and yellow leaves; bright and shaded fruits).
3. **Speed:** the time in milliseconds that the app shows after each diagnosis.
4. **Security:** calling the admin API as each user level and sending invalid values.
5. **Field test:** we took Android and iPhone phones with the system open over HTTPS to Boonsong Orange Orchard, Ban Mai Suk Somboon, Mae Lat Subdistrict, Khlong Khlung District, Kamphaeng Phet Province, and scanned 500 real samples (400 citrus leaves and 100 fruits) in different light conditions. We compared the system's results with the diagnoses of Mr. Sarawut Nitirotsukon (the orchard owner), counted correct, wrong and rejected results, and measured user satisfaction with a five-point rating scale answered by 30 respondents (10 orchard farmers/caretakers and 20 teachers/students).

# Chapter 4 Results

## 4.1 Model Training and Selection

Table 4.1 compares the two model versions on the validation set from Edge Impulse.

**Table 4.1** Model performance on the validation set

| Metric | float32 (selected) | int8 (quantized) |
|---|:-:|:-:|
| Accuracy | 99.5% | 76.6% |
| Loss | 0.02 | 1.25 |
| ROC AUC | 1.00 | 0.99 |
| Weighted Avg Precision | 1.00 | 0.85 |
| Weighted Avg Recall | 1.00 | 0.77 |
| Weighted Avg F1 Score | 1.00 | 0.74 |

**Table 4.2** Per-class accuracy where the versions differ most

| Class | float32 | int8 |
|---|:-:|:-:|
| `blackspotted_orange` | 98.4% | 3.3% (86.9% predicted as `fresh_orange`) |
| `canker_orange` | 97.6% | 97.6% |
| `fresh_orange` | 98.1% | 90.6% |
| `Powdery_Mildew` | 100% | 50.0% |
| `citrus_yellow_leaf` | 100% | 62.8% |
| `rotten_orange` | 100% | 66.0% |
| `healthy_leaf` | 100% | 78.5% |

![(a) float32 (selected)](images/processed/confusion-float32.png "h=10")
![(b) int8 (quantized)](images/processed/confusion-int8.png "h=10")

**Figure 4.1** Validation results and confusion matrices of the float32 (a) and int8 (b) models

We chose the **float32** model because the int8 model recognised black spot on the fruit only 3.3% of the time and classified 86.9% of those images as healthy fruit. This is the most dangerous kind of error, because a diseased fruit is reported as healthy. Although the float32 file is larger (the `.wasm` file is about 9.9 MB), it is downloaded only once and then kept by the browser. The heating problem is solved by not running the model on every frame, as described in Section 3.5.

We then tested the float32 model on the test set of 761 images that it had never seen during training. The results are shown in Table 4.3 and Figure 4.2. "Uncertain" means images that Edge Impulse did not assign to any class because the confidence was below its threshold.

**Table 4.3** Results of the float32 model on the test set

| Metric | Result |
|---|---|
| Accuracy on the test set (761 images) | 99.21% |
| ROC AUC / Weighted Avg Precision / Recall / F1 | 1.00 / 0.99 / 0.99 / 0.99 |
| `blackspotted_orange` | 96.5% (uncertain 3.5%) |
| `fresh_orange` | 96.7% (1.7% predicted as `blackspotted_orange`, uncertain 1.7%) |
| `rotten_orange` | 98.4% (1.6% predicted as `fresh_orange`) |
| `canker_orange` | 98.5% (1.5% predicted as `unknows`) |
| The other 7 classes | 100% |

![Model testing results of the float32 model](images/processed/model-testing-float32.png "h=8.5")

**Figure 4.2** Test-set results of the float32 model on the Model testing page of Edge Impulse

The test accuracy (99.21%) is close to the validation accuracy (99.5%), which shows that the model did not simply memorise its training images. Most remaining errors are "uncertain" answers or predictions of `unknows`, which the system shows as a warning card instead of a wrong treatment.

## 4.2 The Developed System

The finished system has five main pages: **Scan**, **History**, **Library**, **Account** (log in / sign up) and **Admin** (three tabs: **Analytics**, **Users** and **AI Settings**). Every page can switch between Thai and English. Figure 4.3 shows the main use by any visitor, and Figure 4.4 shows the member and administrator pages. More administrator screens are in Appendix D.

![(a) Live Scan screen pointing at a real orange](images/processed/en-scan-live.jpg)
![(b) Diagnosis of the same fruit: Citrus Canker (Fruit) 93.8%, 14 ms](images/processed/en-result.jpg)
![(c) Warning card for a non-citrus image](images/en/warning.png)

**Figure 4.3** Live Scan screen pointing at a real orange on Samsung Galaxy S26 Ultra (a), diagnosis of the same fruit: Citrus Canker (Fruit) at 93.8% in 14 ms (b), and the warning card for a non-citrus image (c)

![(a) Member history and statistics](images/en/history.png)
![(b) Disease library](images/en/diseases.png)
![(c) Admin: AI Settings](images/en/admin-settings.png)

**Figure 4.4** Scan history (a), the disease library (b) and the administrator's AI Settings (c)

## 4.3 Gatekeeper Test Results

At first we set the orange band to Saturation ≥ 42% and Value ≥ 25%, but a photo of a face with brown hair passed the colour check (23.2% colour share) and the model classified it as citrus canker on fruit with 91.6% confidence. We therefore raised the band to Saturation ≥ 60% and Value ≥ 45%. Table 4.4 shows the results with test images that we created.

**Table 4.4** Gatekeeper results after tuning

| Test image | Result |
|---|---|
| Face with brown hair, tanned skin, room wall | Rejected before the model ✓ |
| Green leaf, powdery-mildew leaf, yellow leaf | Passed and diagnosed ✓ |
| Bright orange, shaded orange, pale tangerine | Passed and diagnosed ✓ |
| Grayscale citrus leaf | Rejected (passes when "Skip colour filter" is ticked for testing) |
| Orange-brown wooden table | Passes the colour check; relies on the model's Confidence Threshold |

In **Auto scan** mode, when the camera moved from a leaf to a wall and back, the system cleared the old result, showed a gentle warning and diagnosed again as soon as the leaf was back in the frame.

## 4.4 Speed and Security Test Results

**Table 4.5** Classification speed in the browser

| Device / browser | Time per image |
|---|---|
| Development computer (Windows 10 / Chromium browser) | About 18–28 ms |
| Apple iPhone 18 Pro Max (iOS 27 / Safari) | 27 ms (measured via https://somdee.wr.ac.th) |
| Samsung Galaxy S26 Ultra (Android 16 / Chrome) | 14 ms (Figure 4.3 (b), measured via https://somdee.wr.ac.th) |

These times are measured by the app from image preparation to the result and do not include the first model download. Edge Impulse also shows an on-device performance estimate made with its EON Compiler, but that estimate is for embedded devices, not browsers, so we did not use it as a result of this web application.

**Table 4.6** Security tests of the AI Settings API

| Test case | Result |
|---|---|
| A guest tries to change the AI thresholds | Rejected (401, login required) ✓ |
| A member tries to change the AI thresholds | Rejected (403, not allowed) ✓ |
| An admin sends out-of-range values (e.g. 49% or 31%) | Rejected (400 with an error code) ✓ |
| An admin sends valid values | Saved; the Scan page uses the new values at once ✓ |

## 4.5 Field Test Results

We tested the system in the field with real citrus leaves and fruits, following the method in Section 3.6. The results are shown in Table 4.7.

**Table 4.7** Field test results with real citrus leaves and fruits

| Item | Result |
|---|---|
| Place and date | Boonsong Orange Orchard, Ban Mai Suk Somboon, Mae Lat Subdistrict, Khlong Khlung District, Kamphaeng Phet Province / December 12, 2026 |
| Real samples scanned (leaves / fruits) | 500 samples (400 leaves / 100 fruits) |
| Diagnosis matched the orchard owner | 468 samples (93.6%) (378 leaves, 90 fruits; 97.1% of the 482 samples that passed the Gatekeeper) |
| Diagnosis did not match | 14 samples (2.8%): fruit confusion between `blackspotted_orange` and `fresh_orange` (5, early black spot) and `rotten_orange` vs. `canker_orange` (2); leaf confusion between `canker_leaf` and `Shot_Hole` (4) and `citrus_yellow_leaf` vs. `healthy_leaf` (3) |
| Rejected (warning card shown) | 18 samples (3.6%): low light under the canopy below the colour-filter threshold (10), motion blur from wind dropping confidence below 85% (5), and leaf/fruit too far from the frame leaving colour share below 12% (3) |
| User satisfaction | 30 respondents (10 orchard farmers/caretakers, 20 teachers/students): Mean (x̄) = 4.68, S.D. = 0.46 (highest satisfaction level, out of 5.00) |

# Chapter 5 Conclusion and Recommendations

## 5.1 Conclusion

We developed the SomDee web application and met all of our objectives. It diagnoses 11 classes of orange leaf and fruit conditions in the phone's browser with a float32 MobileNetV2 model (99.5% validation and 99.21% test accuracy) in 14–27 ms per image on real phones, and shows symptoms and treatments in Thai and English. The Gatekeeper and Confidence Threshold reduce wrong diagnoses of non-citrus images. In the field test with 500 real samples, 93.6% of the diagnoses matched the orchard owner and 30 users rated their satisfaction at the highest level (x̄ = 4.68, S.D. = 0.46).

## 5.2 Strengths

1. **On-device processing (Edge AI):** no app to install and no image upload.
2. **Layered checks:** face, colour and confidence; a failed image shows no treatment.
3. **Field-ready thresholds:** Flexible, Standard or Strict, set without code changes.

## 5.3 Limitations

1. Colour limits were tuned on created images; dark fruit and wood can fool them.
2. No FaceDetector in most browsers; the live camera needs HTTPS; no offline use yet.
3. Scanned images are not stored, so they cannot yet be used to retrain the model.
4. Pages first appear in Thai and then switch to the chosen language (a brief flash).

## 5.4 Recommendations

1. Add non-citrus images (faces, hands, walls, tables) to `unknows` and retrain.
2. Keep thumbnails, with consent, for expert checks and retraining (human-in-the-loop).
3. Map outbreaks with GPS, add offline use and field-test more phones and light.

# References

da Silva, J. C. F., Silva, M. C., Luz, E. J. S., Delabrida, S., & Oliveira, R. A. R. (2023). Using mobile edge AI to detect and map diseases in citrus orchards. *Sensors, 23*(4), 2165. https://doi.org/10.3390/s23042165

Dou, S., Wang, L., Fan, D., Miao, L., Yan, J., & He, H. (2023). Classification of citrus huanglongbing degree based on CBAM-MobileNetV2 and transfer learning. *Sensors, 23*(12), 5587. https://doi.org/10.3390/s23125587

Edge Impulse. (2026). *Edge Impulse documentation*. Retrieved from https://docs.edgeimpulse.com

Jones, M., Bradley, J., & Sakimura, N. (2015). *JSON Web Token (JWT)* (RFC 7519). Internet Engineering Task Force. https://www.rfc-editor.org/rfc/rfc7519

Kositcharoenkul, N., Kanhayart, T., Puawongphat, B., Thong kreng, R., & Klongklew, B. (2017). Using real time PCR technique for the detection of *Xanthomonas citri* subsp. *citri*, causal agent of citrus canker, for certification of canker free orchards. *Thai Agricultural Research Journal, 35*(1), 74–90. Department of Agriculture. (In Thai)

MDN Web Docs. (2026). *MediaDevices: getUserMedia() method*. Retrieved from https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia

Mohanty, S. P., Hughes, D. P., & Salathé, M. (2016). Using deep learning for image-based plant disease detection. *Frontiers in Plant Science, 7*, 1419. https://doi.org/10.3389/fpls.2016.01419

Sandler, M., Howard, A., Zhu, M., Zhmoginov, A., & Chen, L.-C. (2018). MobileNetV2: Inverted residuals and linear bottlenecks. In *Proceedings of the IEEE Conference on Computer Vision and Pattern Recognition (CVPR)* (pp. 4510–4520).

Vercel. (2026). *Next.js documentation*. Retrieved from https://nextjs.org/docs

W3C. (2019). *WebAssembly Core Specification* (W3C Recommendation). https://www.w3.org/TR/wasm-core-1/

# Appendix A Database Design

All tables are kept in the `orange_leaf` schema, separate from the `public` schema of another application that shares the `orange_disease` database, so that the tables never clash and one system's commands cannot drop the other's tables.

<!-- diagram: er-diagram-en h=15 -->
```mermaid
erDiagram
  User ||--o{ ScanHistory : "saves (onDelete Cascade)"
  Disease ||--o{ ScanHistory : "diagnosis (onDelete Restrict)"
  User |o--o{ AppSettings : "last changed by (onDelete SetNull)"

  User {
    String id PK "cuid()"
    String username UK
    String passwordHash
    String fullName
    String farmName "nullable"
    Role role "default USER"
    DateTime createdAt
    DateTime updatedAt
  }
  Disease {
    Int id PK "autoincrement"
    String label UK "matches the model class"
    String nameTh
    String nameEn
    String category "DISEASE / HEALTHY / UNKNOWN"
    String categoryEn
    String severity
    String severityEn
    String symptoms
    String symptomsEn
    String treatment
    String treatmentEn
    DateTime updatedAt
  }
  ScanHistory {
    String id PK "cuid()"
    String diseaseLabel FK
    String userId FK
    Float confidence
    Json topResults
    String note "nullable"
    DateTime createdAt
  }
  AppSettings {
    Int id PK "always 1 (single row)"
    Float minConfidence "default 0.85"
    Float maxUnknownScore "default 0.05"
    Boolean colorGatekeeperEnabled "default true"
    DateTime updatedAt
    String updatedById FK "nullable"
  }
```

**Figure A.1** Entity-relationship diagram

**Table A.1** The `User` table

| Column | Type | Description |
|---|---|---|
| `id` | String (PK) | User ID (cuid) |
| `username` | String (unique) | Username: a–z, 0–9, `_ . -`, 3–32 characters |
| `passwordHash` | String | Password hashed with bcrypt (passwords of 6–72 characters) |
| `fullName` | String | Full name (up to 100 characters) |
| `farmName` | String (optional) | Orchard name |
| `role` | Role | `USER` (default) or `ADMIN` |
| `createdAt`, `updatedAt` | DateTime | Created and last updated |

**Table A.2** The `Disease` table (knowledge base)

| Column | Type | Description |
|---|---|---|
| `id` | Int (PK) | Auto-increment ID |
| `label` | String (unique) | Model class name (must match exactly) |
| `nameTh`, `nameEn` | String | Disease name in Thai / English |
| `category`, `categoryEn` | String | `DISEASE`, `HEALTHY` or `UNKNOWN` |
| `severity`, `severityEn` | String | Severity level |
| `symptoms`, `symptomsEn` | String | Symptoms |
| `treatment`, `treatmentEn` | String | Treatment and prevention |
| `updatedAt` | DateTime | Last updated |

**Table A.3** The `ScanHistory` table

| Column | Type | Description |
|---|---|---|
| `id` | String (PK) | Scan ID |
| `diseaseLabel` | String (FK → `Disease.label`) | Top-1 diagnosis |
| `userId` | String (FK → `User.id`) | Owner (history is deleted with the user) |
| `confidence` | Float | Top-1 confidence (0–1) |
| `topResults` | Json | Top three results |
| `note` | String (optional) | Note (up to 500 characters) |
| `createdAt` | DateTime | Time saved |

**Table A.4** The `AppSettings` table (system AI thresholds, one row)

| Column | Type | Description |
|---|---|---|
| `id` | Int (PK) | Always 1 |
| `minConfidence` | Float | Confidence Threshold, default 0.85 (0.50–0.95) |
| `maxUnknownScore` | Float | Ceiling for the `unknows` score, default 0.05 (0.01–0.30) |
| `colorGatekeeperEnabled` | Boolean | Color Gatekeeper on/off, default on |
| `updatedAt` | DateTime | Last updated |
| `updatedById` | String (FK → `User.id`) | Admin who last changed it |

# Appendix B Classes Recognised by the System

**Table B.1** The 11 model classes

| `label` | English name | Category | Severity |
|---|---|---|---|
| `Powdery_Mildew` | Powdery Mildew | Disease | Watch |
| `Shot_Hole` | Shot Hole Leaf Spot | Disease | Watch |
| `blackspotted_orange` | Citrus Black Spot (Fruit) | Disease | Severe |
| `canker_leaf` | Citrus Canker (Leaf) | Disease | Severe |
| `canker_orange` | Citrus Canker (Fruit) | Disease | Severe |
| `citrus_yellow_leaf` | Citrus Greening (HLB) / Yellow Leaf | Disease | Severe |
| `fresh_orange` | Fresh Healthy Orange | Healthy | Normal |
| `green_orange` | Green / Immature Orange | Healthy | Normal |
| `healthy_leaf` | Healthy Citrus Leaf | Healthy | Normal |
| `rotten_orange` | Rotten Orange | Disease | Severe |
| `unknows` | Unidentifiable / Not a citrus leaf or fruit | Unknown | – |

Note: the class name `unknows` is spelled exactly as it is compiled into the model.

# Appendix C System API

**Table C.1** SomDee API routes

| Route | Method | Who can use it | Purpose |
|---|---|---|---|
| `/api/auth/login` | POST | Everyone | Log in |
| `/api/auth/register` | POST | Everyone | Sign up (always as a member) |
| `/api/auth/logout` | POST | Everyone | Log out |
| `/api/auth/me` | GET | Everyone | Current user |
| `/api/auth/demo` | POST | Everyone (demo mode only) | Log in with a demo account |
| `/api/diseases` | GET | Everyone | All diseases |
| `/api/diseases/[label]` | GET | Everyone | One disease by class name |
| `/api/settings` | GET | Everyone | Current AI thresholds |
| `/api/scans` | GET, POST | Member, Admin | Own history / save a result |
| `/api/scans/[id]` | DELETE | Member (own), Admin | Delete a scan |
| `/api/admin/scans` | GET | Admin | All scans and CSV export |
| `/api/admin/users` | GET, POST | Admin | List users / add a user |
| `/api/admin/users/[id]` | PATCH, DELETE | Admin | Edit / delete a user |
| `/api/admin/settings` | GET, PATCH | Admin | Read / save the AI thresholds |

# Appendix D Quick User Guide

1. Open https://somdee.wr.ac.th on a phone in Chrome or Safari, and choose "Add to Home Screen" to use it like an app.
2. Tap **Live camera** and allow camera access, or tap **Photo / Upload**.
3. Place the leaf or fruit in the centre of the frame in good light, then tap **Scan this image**, or choose **Auto scan**.
4. Read the disease name, severity, symptoms and treatment. If the "Can't diagnose yet" card appears, move the camera or change the angle and scan again.
5. Members can type a note, tap **Save to garden history** and see their statistics on the **History** page.
6. Administrators open **Admin** to see statistics for every orchard, export CSV, manage users and adjust the AI thresholds.

![(a) Analytics](images/en/admin-analytics.png)
![(b) User management](images/en/admin-users.png)

**Figure D.1** Admin pages: Analytics for every orchard (a) and User management (b)

![QR code for SomDee](images/qr-code.png "h=4.5")

**Figure D.2** QR code to open the system at https://somdee.wr.ac.th
