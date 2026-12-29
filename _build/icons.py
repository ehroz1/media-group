"""Icons of the news without a photo: img/news/<post>.svg. Lines on a 48 grid, one black spot in each."""
import os
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'img/news')
def B(d): return f'<path d="{d}" fill="#171717" stroke="none"/>'   # black spot
def L(d): return f'<path d="{d}"/>'
def C(x, y, r, f=False): return f'<circle cx="{x}" cy="{y}" r="{r}"' + (' fill="#171717" stroke="none"/>' if f else '/>')
ICONS = {
 # tower crane
 'investitsii-v-osnovnoy-kapital-388-mlrd-za-desyat-mesyatsev': L('M16 43V11M22 43V11M16 11l3-7 3 7M6 11h37v5H6zM19 4 6 11M19 4l24 7M16 43l6-7-6-7 6-7-6-6M36 16v9M8 43h22') + B('M31 25h10v9H31z'),
 # factory
 'rost-vvp-uskorilsya-do-45-blagodarya-obrabotke': L('M5 43V25l11 7v-7l11 7V13h9l2 30zM5 43h38M27 7c0-4 6-3 7-5M34 9c1-4 7-2 9-6') + B('M11 36h5v7h-5zM21 36h5v7h-5z'),
 # round table, seats around
 '48-mlrd-soglasheniy-na-investitsionnom-kruglom-stole-v-shymkente': C(24, 24, 11) + ''.join(C(x, y, 3.4, i == 0) for i, (x, y) in enumerate([(24, 5.5), (37.1, 10.9), (42.5, 24), (37.1, 37.1), (24, 42.5), (10.9, 37.1), (5.5, 24), (10.9, 10.9)])) + L('M19 24.5l3.5 3.5 7-7.5'),
 # service bell
 'vvp-vyros-na-83-za-devyat-mesyatsev': L('M8 35a16 16 0 0 1 32 0zM5 41h38M24 19v-4M15 32a9 9 0 0 1 6-7M9 12 6 8M39 12l3-4M24 5V4') + B('M20 11h8v4h-8z'),
 # plane
 'uzbekistan-i-ssha-podpisali-54-soglasheniya-na-12-mlrd': L('M24 3c2.500 0 4 4 4 8v7l16 10v5l-16-5v9l5 4v4l-9-3-9 3v-4l5-4v-9L4 33v-5l16-10v-7c0-4 1.500-8 4-8z') + B('M10 19h4v6l-4 2.500zM34 19h4v8.500L34 25z'),
 # atom
 '47-mlrd-energeticheskih-sdelok-i-plany-esche-dvuh-aes': ''.join(f'<ellipse cx="24" cy="24" rx="20" ry="7.500" transform="rotate({a} 24 24)"/>' for a in (0, 60, 120)) + C(24, 24, 3.6, True),
 # train
 'promyshlennost-52-otkryta-zheleznaya-doroga-balykchy-kochkor': L('M12 32V12c0-5 5-8 12-8s12 3 12 8v20c0 2-2 4-4 4H16c-2 0-4-2-4-4zM12 23h24M20 4v0M17 36l-7 8M31 36l7 8M14 40h20') + B('M16 11h16v8H16z') + C(18, 29.5, 1.8) + C(30, 29.5, 1.8),
 # line going up
 'mvf-povysil-prognoz-rosta-kyrgyzstana-na-2026-god-do-9': L('M6 4v38h38M12 34l9-9 7 5 14-18M33 11l9.500 0.500L43 21') + C(21, 25, 2.6, True) + C(28, 30, 2.6, True),
 # rocket
 'yunktad-otnosit-kyrgyzstan-k-samym-bystrorastuschim-ekonomikam-azii': L('M24 3c7 5 9 12 9 18v11H15V21c0-6 2-13 9-18zM15 23l-7 8v8l7-5M33 23l7 8v8l-7-5M20 38v3M24 37v8M28 38v3') + C(24, 19, 3.8, True),
 # dam
 'rogunskaya-ges-3-y-agregat-v-sentyabre-2027-go-esche-tri-k-2031-mu': L('M4 12h40M10 12l-4 22M38 12l4 22M10 12v-6h28v6M16 12v14M24 12v14M32 12v14M4 36c3-3 5-3 8 0s5 3 8 0 5-3 8 0 5 3 8 0 5-3 8 0M4 43c3-3 5-3 8 0s5 3 8 0 5-3 8 0 5 3 8 0 5-3 8 0') + B('M13.500 23h5v7h-5zM21.500 23h5v7h-5zM29.500 23h5v7h-5z'),
 # wheat
 'vvp-vyros-na-83-za-devyat-mesyatsev-tajikistan': L('M24 45V14' + ''.join(f'M24 {y}c-7 0-10-4-10-9 6 0 10 3 10 9zM24 {y}c7 0 10-4 10-9-6 0-10 3-10 9z' for y in (37, 28))) + L('M24 19c-7 0-10-4-10-9 6 0 10 3 10 9zM24 19c7 0 10-4 10-9-6 0-10 3-10 9z') + B('M24 13c-4-3-4-8 0-11 4 3 4 8 0 11z'),
 # bank
 'vsemirnyy-bank-odobril-vtoroy-etap-finansirovaniya-roguna': L('M4 17 24 5l20 12zM10 17v18M19 17v18M29 17v18M38 17v18M7 35h34M4 42h40') + C(24, 12.4, 2.3, True),
 # container ship
 'zhd-perevozki-po-osi-vostok-zapad-21-port-baku-prinyal-100-000-teu': L('M4 28h40l-5 11H9zM10 28V18h9v10M19 28V11h9v17M28 18h9v10M19 18h9M4 44c3-2 5-2 8 0s5 2 8 0 5-2 8 0 5 2 8 0 5-2 8 0') + B('M19 11h9v7h-9zM28 18h9v10h-9z'),
 # bars
 'vvp-vyros-na-17-do-681-mlrd-za-desyat-mesyatsev': L('M4 43h40M8 43V30h7v13M20.500 43V22h7v21M7 21 20 11l6 4L40 4M31 4h9v9') + B('M33 16h7v27h-7z'),
 # compass
 'strategiya-2027-2030-sredniy-rost-33-neneftyanoy-sektor-44': C(24, 24, 20) + L('M24 4v4M24 40v4M4 24h4M40 24h4M33 15l-5 13-13 5 5-13z') + B('M33 15l-5 13-8-8z'),
 # power line
 'gruziya-azerbaydzhan-turtsiya-i-bolgariya-podpisali-soglashenie-o-chistoy-energetike': L('M13 44 21 4h6l8 40M8 14h32M11 23h26M16.500 27 33 36M31.500 27 15 36M8 14v4M40 14v4M20 14l4-6 4 6') + B('M26 27h-5l-3 8h4l-2 7 9-10h-5z'),
 # sprout
 'vvp-vyros-na-74-za-devyat-mesyatsev-mvf-povysil-prognoz': L('M24 34V17M24 24C14 24 9 18 9 9c10 0 15 6 15 15zM8 34h32M11 34l3 10h20l3-10') + B('M24 19c0-9 5-14 15-14 0 9-5 14-15 14z'),
 # microphone
 'v-tbilisi-proshel-vtoroy-tbilisi-financial-summit': L('M17 11a7 7 0 0 1 14 0v14a7 7 0 0 1-14 0zM10 23c0 9 6 14 14 14s14-5 14-14M24 37v7M15 44h18') + B('M17 17V11a7 7 0 0 1 14 0v6z'),
 # road
 'tripp-perehodit-k-prakticheskoy-realizatsii': L('M20 18 7 44M28 18l13 26M4 18h40M24 21v3M24 28v5M24 38v6M4 18l9-10 6 7M29 18l7-8 8 8') + B('M18.500 14a5.500 5.500 0 0 1 11 0v0h0v4h-11z'),
 # signed paper
 'parlament-ratifitsiroval-ramochnoe-soglashenie-s-ssha-po-tripp': L('M10 4h20l8 8v32H10zM30 4v8h8M16 14h8M16 20h16M16 26h16M15 37c2-5 4-5 4-1s3 1 5 0') + C(31, 35, 4, True),
 # gauge
 'ekonomicheskaya-aktivnost-69-za-devyat-mesyatsev': L('M8 39a20 20 0 1 1 32 0zM24 7v5M10 14l3.500 3.500M4.500 27h5M43.500 27h-5M24 30l9-13') + C(24, 30, 3.6, True),
}
for k, v in ICONS.items():
    open(f'{OUT}/{k}.svg', 'w').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="#171717" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + v + '</svg>\n')
