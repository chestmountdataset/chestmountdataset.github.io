# Chest-Mount RTK Pedestrian Navigation Dataset

A pedestrian inertial dataset recorded with a low-cost unit worn on the chest. One geo-referenced (WGS84) reference
trajectory follows the wearer from open sky through building entrances and over floor changes, and its accuracy is
measured on the recorded routes. A navigation system trained on the data, ChestNav, runs in real time on the
microcontroller of the unit.

**Website:** https://chestmountdataset.github.io/

> **Status.** Version 1.0 is in preparation together with the paper. The figures below describe that version and may
> still change.

## At a glance

| | |
|---|---|
| Recordings | 143, from 13 units |
| Ground-truth time | 36.3 h, on 63 days between October 2025 and December 2026 |
| Recorded distance | 131 km (median recording 13 min, 0.75 km) |
| Outdoor | 109 recordings, 24.6 h, 89.5 km |
| Indoor and mixed | 34 recordings, 11.7 h, 41.6 km |
| Buildings | 4, with 2 to 8 floors per walk, and a roofed market |
| Door crossings | 101 (55 entries, 46 exits) |
| Floor changes | 148, by stairs and elevators |
| Labelled subsets | backward walking, sidestepping, unit rotated by 90° or 180°, walks recorded by 2 or 3 units at once |

Hours and distance are summed over the recordings. On 16 walks two or three units recorded the same route at the same
time (34 recordings), so the recorded distance is not the distance walked.

## The device

<img src="assets/img/rig_worn_crop.jpg" alt="The chest mount as worn: reference receiver with two GNSS antennas, unit clipped above it" width="360"> <img src="assets/img/rig_table.jpg" alt="Front view of the chest mount on a table" width="360">

The unit is a KTag: a tag built around an ESP32-S3 microcontroller and worn on the chest. All 13 units carry the same
inertial, magnetic and pressure sensors. Its GNSS receiver is a u-blox NEO-F10N. The units that record the outdoor
reference carry a u-blox ZED-F9P RTK module in its place; they only collect data, and ChestNav runs on units with the
NEO-F10N. On walks that enter buildings the unit is clipped above the Vision-RTK 2 reference on one chest mount
(photos).

## What is in a recording

| Stream | Source | Rate |
|---|---|---|
| Acceleration, angular rate | Bosch BHI360 | 100 Hz (200 Hz in 18 recordings) |
| Magnetic field | Bosch BMM350 | 30 to 50 Hz |
| Pressure | Bosch BMP581 | 12.5 Hz |
| Consumer GNSS | u-blox NEO-F10N of the unit; for units with the RTK module, a phone carried by the wearer | 1 Hz |
| Attitude and steps | firmware of the unit (ESP32-S3) | 100 Hz, per step |
| Reference, outdoor | u-blox ZED-F9P (RTK), antenna on a chest unit | 1 Hz |
| Reference, indoor | Fixposition Vision-RTK 2, on the same chest mount as the unit | logged by the unit |

The consumer GNSS is a recorded stream and never part of the ground truth. 133 of the 143 recordings have it: 99 from
a phone and 34 from the unit.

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
ground-truth trajectory with its per-sample flag, the synchronisation parameters, and one table with unit, day, walk,
motion, mount and role of every recording.

## Ground truth

**Outdoors** the reference is built from fixed RTK epochs. Over the 109 outdoor recordings, RTK is fixed in 90.4% of the
epochs between the first and the last fix, with a median of 98.6% per recording.

**Indoors** the reference is the position of the RTK and visual-inertial receiver on the chest mount: an RTK fix under
open sky, then the same frame inside. It was compared with a phone tracker at points marked on the floor plan.

### Indoors, against a phone tracker

In two indoor runs a phone running ARCore was rigidly attached to the reference, and both were compared at the marked
points (mean error, preliminary; two runs of 15 min over five and six floors).

| Alignment to the plan | Reference | ARCore |
|---|---:|---:|
| Separately on every stair-free segment | 0.84 and 0.66 m | 1.19 and 0.76 m |
| Once per run | 1.05 and 0.80 m | 29.5 and 30.7 m |

Within a segment without stairs the two are equivalent. Over a whole run the phone tracker loses its heading in the
stairwells, while the reference keeps one frame through doors, stairwells and floors.

## Splits

| | Recordings | Hours | km |
|---|---:|---:|---:|
| Test (five-fold cross-validation) | 69 | 15.9 | 57.1 |
| Test only (in no training set: a roofed market, a new wearer) | 3 | 1.9 | 7.3 |
| Training only | 71 | 18.5 | 66.7 |

Folds are grouped over collection days and multi-unit walks, so a route walked on one day is never in training and test
at once. Who wore the unit was not recorded per recording, so there is no split by person.

## Benchmark

Five-fold cross-validation over all 69 test recordings, every kind of motion together: 63 with normal walking, 4 with
backward walking and 2 with sidestepping. Errors are computed in the geo-referenced frame, without aligning the estimate
to the ground truth. The three test-only recordings are in no training set and have a row of their own.

| Velocity source | Parameters | Velocity RMSE, outdoor / indoor (m/s) | Drift after 5 min, GT heading (m) | ATE / RTE, heading of the unit (m) |
|---|---:|---:|---:|---:|
| SR16, int8 (runs on the unit) | 67 k | 0.072 / 0.089 | 3.9 | 30.5 / 11.3 |
| TCN40, int8 | 51 k | 0.071 / 0.087 | 3.6 | 30.4 / 11.3 |
| RoNIN ResNet-18, retrained | 4.6 M | 0.068 / 0.085 | 4.3 | 30.5 / 11.2 |
| RoNIN LSTM, retrained | 217 k | 0.100 / 0.118 | 4.3 | 30.8 / 11.3 |
| RoNIN TCN, retrained | 540 k | 0.090 / 0.108 | 3.3 | 30.7 / 11.3 |
| TLIO-style, retrained | 5.0 M | 0.111 / 0.130 | 5.2 | 30.9 / 11.4 |
| RoNIN ResNet-18, published weights | 4.6 M | 0.237 / 0.218 | 13.1 | 34.2 / 12.9 |
| Step-based dead reckoning of the unit | n/a | 0.142 / 0.190 | 6.7 | 38.9 / 14.2 (66 recordings) |
| SR16, int8, on the three test-only recordings | 67 k | – / 0.086 | 5.2 | 12.4 / 8.3 |

The step-based row has 66 recordings: the unit counted too few steps in two normal and one sidestepping recording. Drift
is the median over the 49 recordings in which every source reaches the 5-minute mark. ATE and RTE follow the RoNIN
code (RTE over 60 s): the start position and the initial heading come from the ground truth, the heading after that
from the unit; they are the mean over recordings; RMSE is the median over recordings. The int8 networks are calibrated on
all recordings of the training part of each fold. The last row is over three recordings of two walks, too few to rank
the networks on.

On the backward and sidestepping walks alone, the step-based dead reckoning is 253 and 68 m off after five minutes and
the retrained networks 4 to 19 m (SR16: 10 and 11 m), against 3 to 5 m in normal walking (ground-truth heading). These
are three backward and two sidestepping walks, too few to rank the networks on. Recordings with a rotated
unit are training-only and not part of the table.

## ChestNav: navigation on the chest unit

ChestNav tracks the wearer from outdoors into a building and over its floors, in real time on the microcontroller of the
unit, without infrastructure in the building and without action of the wearer at the entry.

1. **Velocity.** A causal streaming 1-D ResNet with 67 k parameters, quantised to int8, gives a forward and a lateral
   velocity every 0.2 s from the IMU in a gravity-aligned frame.
2. **Outdoors.** A Kalman filter estimates the offset between the yaw of the unit and the course of consumer GNSS; a
   second one tracks the position.
3. **Building entry.** When no good fix has arrived for 20 s and the track has passed within 15 m of a mapped entrance,
   it is anchored there: start position, building and floor.
4. **Indoors.** A filter with 500 particles propagates with the network velocity on the walkable area of the floor; the
   barometer selects the floor.
5. **Map.** Walkable grid per floor and entrances from an indoor map tool, registered to the reference.

Cost on the ESP32-S3 (160 MHz): network step 7.6 ms, particle-filter step 5.0 ms, one output about 22 ms of a 200 ms
cycle, model 72 kB.

<img src="assets/img/chestnav_floor_walks.png" alt="Two walks on one floor: marked points, step-based track, network track and map-filter track" width="720">

Example: two loops on one floor of a building of the dataset, walked after the dataset was frozen, with stops at points
marked on the floor plan. The network ran on the unit, without GNSS and without a map; every trajectory is anchored at
the first marked point. Median error at the marked points:

| | (a) normal walking | (b) with sidestepping and backward walking |
|---|---:|---:|
| Walk | 185 m, 13 points | 212 m, 16 points |
| Step-based dead reckoning of the unit | 5.6 m | 16.3 m |
| Velocity network on the unit | 3.6 m | 4.7 m |
| Velocity network with the map filter | 1.0 m | 1.5 m |

The map filter is the filter code of the unit, replayed on a computer (median of 10 runs). These are two walks on one
floor: over seven walks scored this way the medians are 3.7 m for the network and 1.4 m with the map filter.

Video: [a live walk from outdoors over several floors](assets/video/chestnav_live_walk.mp4) (2 min 51 s at 4× speed,
22 MB). The unit computes the velocity and sends it over the mobile network; a server runs the map filter and a phone
shows the position on the floor plan. Faces and place names are blurred. The walk has no marked points, so no error is
counted for it. The track of the map filter in this walk, floor by floor and coloured by walking style:
[assets/img/chestnav_live_walk_track.png](assets/img/chestnav_live_walk_track.png).

## Download

| Version | Content | Status | Link |
|---|---|---|---|
| **1.0** | The dataset described above: 143 recordings, raw streams, ground truth with quality flags, building maps, roles and folds | in preparation, released with the paper | to be announced |

**Licence.** To be stated with version 1.0. Until then, please ask before redistributing the data.

**Code.** Reading and scoring scripts, the five folds and the baselines are released with version 1.0.

**Privacy.** The recordings hold sensor streams only: no images, no audio, no names. The reference trajectories are
geo-referenced, so the data show where each walk took place.

## Citation

The paper that describes the dataset is in preparation. Until it is published, please cite this page:

```bibtex
@misc{chestmount_rtk_dataset,
  title        = {Chest-Mount {RTK} Pedestrian Navigation Dataset},
  howpublished = {\url{https://github.com/chestmountdataset/chestmountdataset.github.io}},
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

- **23 Dec 2026.** Benchmark rerun on the 143-recording content, with a row for the three test-only recordings.
- **23 Dec 2026.** Video of a live walk from outdoors over several floors, and the track of its map filter floor by floor, added to the ChestNav section.
- **23 Dec 2026.** Content updated to 143 recordings: two walks of December 2026 added as test only (a roofed market, a
  new wearer). The benchmark will be rerun on this content.
- **23 Dec 2026.** Photos of the chest mount, receiver models, comparison of the reference with a phone tracker, and a
  section on ChestNav. Website moved to chestmountdataset.github.io.
- **Dec 2026.** Page and README rewritten for version 1.0 (in preparation): indoor and mixed walks, measured ground-truth
  accuracy, benchmark. Website added.

## This repository

The website is static: `index.html`, `assets/` (style, script, data for the figures). No build step. To view it locally:

```bash
python3 -m http.server 8000
```
