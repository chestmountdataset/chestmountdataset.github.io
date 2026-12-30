# ChestNav: Chest-Mounted Inertial Navigation Dataset

A pedestrian inertial dataset recorded by volunteers with a low-cost unit worn on the chest. One geo-referenced (WGS84)
reference trajectory follows the wearer from open sky through building entrances and over floor changes. The recordings
include running, backward walking, sidestepping and rotated mounts. Emergency response motivates the design; all data
were collected under normal conditions.

**Website:** https://chestmountdataset.github.io/

> **Status.** Version 1.0 is in preparation together with the paper. The figures below describe that version and may
> still change.

## At a glance

| | |
|---|---|
| Recordings | 129, from 18 units |
| Ground-truth time | 26.3 h, on 50 days between October 2025 and December 2026 |
| Recorded distance | 104.7 km (median recording 9.2 min, 0.57 km) |
| Outdoor | 95 recordings, 14.6 h, 63.1 km |
| Indoor and mixed | 34 recordings, 11.7 h, 41.6 km |
| Buildings | 4, with 2 to 8 floors per walk; also a roofed market |
| Door crossings | 101 (55 entries, 46 exits) |
| Floor changes | 148, by stairs and elevators |

| Motion | Recordings | Hours | km |
|---|---:|---:|---:|
| Normal walking, standard mount | 90 | 16.4 | 62.9 |
| Normal walking, mount rotated by 90° (3) or 180° (2) | 5 | 2.6 | 8.7 |
| Walk–run, three people, up to 3.8 m/s | 24 | 4.5 | 28.1 |
| Backward walking | 5 | 0.9 | 2.5 |
| Sidestepping | 5 | 1.9 | 2.5 |

Hours and distance are summed over the recordings. On 21 walks two or three units recorded together (50 recordings);
counting each walk once leaves 19.2 h and 75.8 km.

## The device

<img src="assets/img/rig_worn_crop.jpg" alt="The chest mount as worn: reference receiver with two GNSS antennas, unit clipped above it" width="360"> <img src="assets/img/rig_table.jpg" alt="Front view of the chest mount on a table" width="360">

The unit is a KTag: a tag built around an ESP32-S3 microcontroller and worn on the chest. All 18 units carry the same
inertial, magnetic and pressure sensors. Its GNSS receiver is a u-blox NEO-F10N. The units that record the outdoor
reference carry a u-blox ZED-F9P RTK module in its place. On routes that enter buildings the wearer also carries a
Fixposition Vision-RTK 2 on a chest harness. The photos show the unit clipped to its mount, as in 11 of the 34 indoor
and mixed recordings; in the other 23 the two devices were not rigidly connected.

## What is in a recording

| Stream | Source | Rate |
|---|---|---|
| Acceleration, angular rate | Bosch BHI360 | 100 Hz (200 Hz in 21 recordings) |
| Magnetic field | Bosch BMM350 | 30 to 50 Hz |
| Pressure | Bosch BMP581 | 12.5 Hz |
| Consumer GNSS | u-blox NEO-F10N of the unit; for units with the RTK module, a phone carried by the wearer | 1 Hz |
| Attitude and steps | firmware of the unit (ESP32-S3) | 100 Hz, per step |
| Reference, outdoor | u-blox ZED-F9P (RTK), antenna on a chest unit | 1 Hz |
| Reference, indoor and mixed | Fixposition Vision-RTK 2, worn on a chest harness | 100 Hz |

The consumer GNSS is a recorded stream and never part of the ground truth. 93 of the 129 recordings have it: 57 from
a phone and 36 from the unit. The gyroscope range is ±125 °/s in the walking recordings, where it clips 0.04% of the
samples; the running recordings are not clipped.

### File format

A recording is one CSV file written by the unit. Each row has a `type` and a time stamp `time(ms)` (UTC milliseconds);
only the columns of that type are filled.

| `type` | Rate | Columns |
|---|---|---|
| `pdr` | 100 Hz | `ax ay az (G)`, `gx gy gz (rps)`, `mx my mz (uT)`, `yaw pitch roll (rad)`, `stride (m)`, `gBiasx gBiasy gBiasz (rps)` |
| `pressure` | 12.5 Hz | `pressure (hPa)`, `temperature (C)` |
| `gnss` | 1 Hz | `lat long (deg)`, `alt (m)`, `vel_north vel_east vel_down (m/s)`, `pdop`, `hor_acc ver_acc (m)`, `sat_used`, and on RTK units `rtk_status` (0 no fix, 1 float, 2 fixed) |
| `vrtk2` | indoor and mixed walks | `pos_x pos_y pos_z (m, ECEF)`, `lat long alt`, orientation quaternion, `fusion_status`, `gnss1_fix gnss2_fix` |

Acceleration is in units of g (about 1.0 at rest), angular rate in rad/s. Version 1.0 adds, per recording, the
ground-truth trajectory with its per-sample flag, the synchronization parameters, and one table with unit, day, walk,
motion, mount and evaluation set of every recording.

## Ground truth

**Outdoors** the reference is built from fixed RTK positions at 1 Hz. They cover 98.0% of the epochs of the 95 outdoor
recordings: 84.1% from the receiver of the unit and 13.9% from a second RTK unit on the same chest. Between fixes less
than 5 s apart the position is interpolated; gaps of 5 to 15 s are bridged with the velocity that the receiver keeps
reporting. Data with longer gaps are not included. Bridged samples are flagged, and gaps longer than 3 s are left out of
training and scoring.

**On routes that enter buildings** the reference is the position of the Vision-RTK 2: RTK under open sky and
visual-inertial odometry inside, in one geo-referenced frame. It was compared with a phone tracker at points marked on
the floor plan.

### Indoors, against a phone tracker

In two indoor runs of 14.5 and 15.0 min over five and six floors of one building, a phone running ARCore was rigidly
attached to the reference. Mean distance to the 51 and 55 marked points after a rigid alignment:

| Alignment to the plan | Reference | ARCore |
|---|---:|---:|
| Once per run | 1.25 and 1.00 m | 29.7 and 30.9 m |
| Separately for every segment between large heading changes of ARCore | 1.04 and 0.86 m | 1.39 and 0.96 m |

Over a whole run the heading of the phone tracker changed strongly in the stairwells, while the reference kept one
frame. Within a segment no difference was detected between the two (sign tests, p = 0.38 and 0.22). The points come from
a floor plan and were not surveyed, so the comparison does not give the absolute position accuracy.

## Evaluation sets

| | Recordings | Hours | km |
|---|---:|---:|---:|
| Test (five-fold cross-validation) | 77 | 13.6 | 47.6 |
| Test unseen (in no training set) | 17 | 3.5 | 16.5 |
| Training only | 35 | 9.3 | 40.7 |

- **Test.** The training and test recordings of a fold share no walk and no collection day. Four of the 77, from
  additional units on backward-walking and sidestepping walks, are scored but never used for training.
- **Test unseen.** *Running* holds all seven recordings of one of the three runners; *Unseen location* holds ten
  recordings at three sites away from the campus.
- **Training only.** The 17 recordings of the other two runners, 16 recordings from walks or days on which the yaw of a
  unit drifted rapidly, including all five with a rotated unit, and two recordings of one indoor walk.

Units and campus routes recur across the folds, so cross-validation measures new walks and days, not new places. Who
wore the unit was logged for the runners only, so a person can appear in both training and test.

## Benchmark

The task is to estimate the horizontal velocity from the chest IMU and to integrate it to a trajectory. Six networks are
trained on ChestNav, in each fold with two random seeds. Two baselines receive no training on it: the published RoNIN
ResNet-18 weights and the step-based dead reckoning in the firmware of the unit.

| Method | Parameters | Test: RMSE, outdoor / indoor (m/s) | Test: ATE / RTE (m) | Running: RMSE (m/s) | Running: ATE / RTE (m) | Unseen location: RMSE (m/s) | Unseen location: ATE / RTE (m) |
|---|---:|---:|---:|---:|---:|---:|---:|
| RoNIN ResNet-18 | 4.6 M | 0.068 / 0.089 | 20.1 / 9.2 | 0.428 | 21.3 / 21.7 | 0.121 | 12.1 / 12.4 |
| RoNIN LSTM | 217 k | 0.119 / 0.128 | 20.3 / 9.3 | 0.701 | 24.2 / 22.9 | 0.174 | 12.2 / 12.5 |
| RoNIN TCN | 540 k | 0.126 / 0.137 | 21.4 / 9.5 | 0.507 | 18.7 / 20.1 | 0.191 | 12.1 / 12.5 |
| TLIO-style | 5.0 M | 0.117 / 0.132 | 20.6 / 9.5 | 0.684 | 30.3 / 27.0 | 0.208 | 12.5 / 12.5 |
| CTIN-style | 559 k | 0.079 / 0.097 | 20.5 / 9.3 | 0.512 | 24.4 / 22.4 | 0.167 | 12.0 / 12.4 |
| EqNIO-style | 5.2 M | 0.091 / 0.097 | 20.0 / 9.2 | 0.540 | 31.7 / 25.5 | 0.154 | 12.4 / 12.6 |
| RoNIN ResNet-18, published weights | 4.6 M | 0.230 / 0.205 | 23.0 / 11.0 | 1.527 | 43.7 / 35.3 | 0.332 | 14.1 / 12.8 |
| Step-based dead reckoning of the unit* | n/a | 0.142 / 0.181 | 34.2 / 13.0 | 1.795 | 50.1 / 38.4 | 0.290 | 12.8 / 13.0 |

Test has 77 recordings (67 with normal walking, five backward, five sidestepping), Running 7 and Unseen location 10.
RMSE is the error of the two-dimensional velocity vector at reference speeds of 0.6 to 4.0 m/s (from 0.3 m/s in backward
walking and sidestepping), median over recordings. ATE and RTE (60 s) follow RoNIN, as values per horizontal axis, mean
over recordings. The start position and one constant heading offset, taken from the first 20 s of motion, come from the
reference; after that the heading is the yaw of the unit. Integrating the reference velocity with the same yaw already
gives an ATE of 19.5 m on Test, so ATE and RTE mostly show the yaw drift of the units. Gaps, and 13 s in which the
reference failed in an elevator, are not scored. *70 of the 77 Test recordings; in the other seven the unit detected at
most 100 steps.

The networks marked "style" follow the published methods without all of their parts; the CTIN-style network is a
reimplementation. With one runner and three sites, the Test unseen columns do not rank the networks.

## Download

| Version | Content | Status | Link |
|---|---|---|---|
| **1.0** | The dataset described above: 129 recordings, raw streams, ground truth with flags, building maps, evaluation sets and folds | in preparation, released with the paper | to be announced |

**License.** To be stated with version 1.0. Until then, please ask before redistributing the data.

**Code.** Reading and scoring scripts, the five folds and the baselines are released with version 1.0.

**Privacy.** The recordings hold sensor streams only: no images, no audio, no names. The reference trajectories are
geo-referenced, so the data show where each walk took place.

## Citation

The paper that describes the dataset is in preparation. Until it is published, please cite this page:

```bibtex
@misc{chestnav_dataset,
  title        = {{ChestNav}: Chest-Mounted Inertial Navigation Dataset},
  howpublished = {\url{https://chestmountdataset.github.io}},
  year         = {2026},
  note         = {Version 1.0 in preparation}
}
```

## Related publications

- The unit and a cloud-based system on it: "A Device–Cloud Split Fusion Architecture for Seamless Indoor–Outdoor
  Wearable Pedestrian Positioning Over Bandwidth-Constrained Links", IEEE Transactions on Instrumentation and
  Measurement, 2026, [doi:10.1109/TIM.2026.3761234](https://doi.org/10.1109/TIM.2026.3761234).
- The step-based dead reckoning of the firmware: "Real-time Pedestrian Dead Reckoning For IoT Based
  Platform-Independent Positioning System", IEEE SMC 2024,
  [doi:10.1109/SMC54092.2024.10831327](https://doi.org/10.1109/SMC54092.2024.10831327).
- An edge-device system with the same tag: "Edge-Centric Indoor-Outdoor Positioning Using LoRa Communication For
  Emergency Response", IPIN 2026, [doi:10.1109/IPIN72673.2026.11772545](https://doi.org/10.1109/IPIN72673.2026.11772545).
- The indoor map tool: "A Framework for Indoor Map Layout Construction in Collaborative Positioning: Optimized Analysis
  of Reachability and Vertical Transitions", IEEE SMC 2025,
  [doi:10.1109/SMC58881.2025.11343596](https://doi.org/10.1109/SMC58881.2025.11343596).

## Contact

Questions, problems with the data and corrections: please open an [issue](https://github.com/chestmountdataset/chestmountdataset.github.io/issues).

## Changelog

- **30 Dec 2026.** Page with the content planned for version 1.0: 129 recordings (26.3 h) and the benchmark of six networks.

## This repository

The website is static: `index.html`, `assets/` (style, script, data for the figures). No build step. To view it locally:

```bash
python3 -m http.server 8000
```
