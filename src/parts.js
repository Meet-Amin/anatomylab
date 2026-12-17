const heart = {
  aorta: [
    'Aorta',
    '#db4746',
    [-0.28, 1.1, 0],
    'The aorta is the large red arch at the top. It carries oxygen-rich blood from the left ventricle out to your body.',
  ],
  pulmonary_artery: [
    'Pulmonary artery',
    '#497eca',
    [1, 0.65, 1],
    'The blue vessel crossing in front of the aorta takes oxygen-poor blood from the right ventricle to the lungs.',
  ],
  vena_cava: [
    'Vena cava',
    '#33559c',
    [-1, 0.65, -0.2],
    'These blue veins return oxygen-poor blood from the upper and lower body to the right atrium.',
  ],
  right_atrium: [
    'Right atrium',
    '#a4537b',
    [-1, -0.15, 0.25],
    'The right atrium receives blood from the venae cavae and sends it down into the right ventricle. It’s on your left in this front view.',
  ],
  left_atrium: [
    'Left atrium',
    '#e17778',
    [1, 0.25, -0.7],
    'The left atrium sits mostly behind the great vessels. It collects oxygen-rich blood from the lungs and feeds the left ventricle.',
  ],
  right_ventricle: [
    'Right ventricle',
    '#b83d54',
    [-0.6, -0.8, 0.5],
    'The right ventricle forms much of the front surface. It pumps blood into the pulmonary artery toward the lungs.',
  ],
  left_ventricle: [
    'Left ventricle',
    '#e45751',
    [0.85, -0.75, 0],
    'The left ventricle forms the pointed tip. Its thick muscular wall pumps blood through the aorta to your entire body.',
  ],
  aortic_valve: [
    'Aortic valve',
    '#e8a15e',
    [0, 0, 1.8],
    'At the base of the aorta, three leaflets work like a one-way door. They open as the left ventricle squeezes and close to keep blood from flowing back.',
  ],
}
const car = {
  front_wing: [
    'Front wing',
    '#f2b824',
    [-0.75, -0.15, 0],
    'The front wing guides airflow around the tires and presses the front wheels into the track. Its adjustable flaps can reduce drag on straights.',
  ],
  nose: [
    'Nose & chassis',
    '#284cc1',
    [-0.36, 0.58, 0],
    'The narrow nose guides air under the car. Behind it, the carbon-fiber survival cell protects the driver.',
  ],
  wheels: [
    'Wheels & tires',
    '#303846',
    [0, 0, 0],
    'The four slick tires transfer braking, cornering and acceleration forces to the road. Their grip depends on temperature and load.',
  ],
  suspension: [
    'Suspension',
    '#8893a6',
    [0, -0.3, 0],
    'The wishbones guide each wheel as it moves over bumps, helping keep the tire in contact with the track.',
  ],
  cockpit: [
    'Cockpit & halo',
    '#385399',
    [0, 1.1, 0],
    'The halo arches above the driver. Its central pillar and curved frame help deflect debris away from the cockpit.',
  ],
  sidepods: [
    'Sidepods & cover',
    '#ca2445',
    [0.17, 1.24, 0],
    'The openings next to the cockpit feed air through the radiators. The sculpted sides also guide airflow toward the rear.',
  ],
  floor: [
    'Floor & diffuser',
    '#53596c',
    [0, -0.76, 0],
    'Air passes beneath the floor and expands through the rising diffuser at the back. Lower pressure underneath helps press the car onto the track.',
  ],
  rear_wing: [
    'Rear wing',
    '#1741a6',
    [0.8, 0.64, 0],
    'The rear wing produces downforce for cornering. In the 2026 rules, both front and rear wings can switch to lower-drag settings.',
  ],
  engine: [
    'V6 engine',
    '#c37a40',
    [0.22, 0.48, 0],
    'Behind the driver, two banks of three cylinders turn the crankshaft. The copper-colored exhaust pipes carry hot gas toward the turbo.',
  ],
  radiators: [
    'Radiators',
    '#478493',
    [0, -0.1, 0],
    'The finned panels inside the sidepods transfer heat from circulating fluid to the air rushing through them.',
  ],
  gearbox: [
    'Gearbox',
    '#868c98',
    [0.62, -0.04, 0],
    'This housing behind the engine contains the gears and differential. Its drive shafts deliver torque to the rear wheels.',
  ],
  brakes: [
    'Brakes & hubs',
    '#b9473b',
    [0, 0, 0],
    'The caliper squeezes pads against the rotating brake disc to slow the wheel. The hub at the center connects the wheel to the upright.',
  ],
  steering: [
    'Steering rack',
    '#af8c54',
    [-0.48, 0.12, 0],
    'The shaft runs from the cockpit to a rack between the front wheels. Turning the steering wheel slides the rack, moving the tie rods.',
  ],
  seat: [
    'Seat & harness',
    '#be343c',
    [-0.34, 0.31, 0],
    'The low, reclined seat supports the driver. The straps hold the shoulders and hips against it during braking and cornering.',
  ],
  battery: [
    'Hybrid battery',
    '#e78922',
    [-0.42, -0.45, 0],
    'The energy store sits low inside the chassis. It stores energy recovered during braking and supplies the electric motor during acceleration.',
  ],
}
export const covers = {
  engine: 'sidepods',
  radiators: 'sidepods',
  gearbox: 'sidepods',
  brakes: 'wheels',
  steering: 'nose',
  seat: 'cockpit',
  battery: 'nose',
}
export const outerPanels = [...new Set(Object.values(covers))]
export const isCar =
  typeof location === 'undefined' || new URLSearchParams(location.search).get('model') !== 'heart'
export const parts = isCar ? car : heart
export const ids = Object.keys(parts)
export const tool = {
  type: 'function',
  name: 'manipulate_3d_model',
  description: 'Change the scene on verbal request. Use all for a global action.',
  parameters: {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        enum: ['highlight', 'isolate', 'remove', 'explode_layer', 'reset_view', 'rotate_to'],
      },
      target_component: { type: 'string', enum: [...Object.keys(car), ...Object.keys(heart), 'all'] },
      explode_factor: { type: 'number', minimum: 0, maximum: 1 },
    },
    required: ['action', 'target_component'],
  },
}
