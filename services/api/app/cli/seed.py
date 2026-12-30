import json
import os
from sqlalchemy import text
from app.db import engine

if os.getenv('APP_ENV') != 'development':
    raise SystemExit('Synthetic seed is permitted only in development')

places = [
    {'id':'a', 'name':'Сквер фонарей (тест)', 'address':'Вымышленная улица, 1', 'category':'Сквер', 'keywords':['сквер','фонари'], 'entrance':'Вход со стороны вымышленной улицы'},
    {'id':'b', 'name':'Поликлиника «Берёзка» (тест)', 'address':'Вымышленная улица, 10', 'category':'Поликлиника', 'keywords':['поликлиника','берёзка','врач'], 'entrance':'Тестовый главный вход'},
    {'id':'c', 'name':'МФЦ (тест)', 'address':'Вымышленная площадь, 2', 'category':'Госуслуги', 'keywords':['мфц','документы'], 'entrance':None},
]
examples = [
    ('Выход из сквера', 'Идите до фонаря', 'Двигайтесь по дорожке до тестового фонаря.', 'Начните у условного выхода из сквера и двигайтесь вдоль дорожки до первого фонаря.'),
    ('Скамейка', 'Следуйте к скамейке', 'Продолжайте по дорожке до условной скамейки слева.', 'Продолжайте по дорожке; тестовая скамейка находится слева от направления движения.'),
    ('Поворот дорожки', 'Подтвердите поворот', 'Остановитесь у поворота и подтвердите ориентир вручную.', 'У условного поворота остановитесь, найдите ориентир и подтвердите его перед продолжением.'),
    ('Ограда', 'Двигайтесь вдоль ограды', 'Продолжайте вдоль условной ограды до её конца.', 'Следуйте вдоль тестовой ограды; наличие препятствий на этом участке неизвестно.'),
    ('Вход в поликлинику', 'Найдите вход', 'Подойдите к тестовому входу поликлиники.', 'В конце условной дорожки расположен тестовый вход в поликлинику «Берёзка».'),
]
paths = [
    [[37.62,55.75],[37.6202,55.7501],[37.6204,55.7502],[37.6206,55.7501],[37.6208,55.7502],[37.621,55.7503]],
    [[37.62,55.75],[37.62015,55.7499],[37.62035,55.7499],[37.62055,55.75],[37.6208,55.7501],[37.621,55.7503]],
]
with engine.begin() as conn:
    for place in places:
        conn.execute(text('INSERT INTO places VALUES (:id, CAST(:data AS jsonb), true) ON CONFLICT (id) DO NOTHING'), {'id':place['id'], 'data':json.dumps(place, ensure_ascii=False)})
    for route_id, status, valid, variant in [('test-route-1','published','2099-12-31',0), ('test-route-2','published','2099-12-31',1), ('draft','draft','2099-12-31',0), ('archived','archived','2099-12-31',0), ('expired','published','2000-01-01',0)]:
        version = route_id + '-v1'
        lengths = [conn.execute(text('SELECT ST_Length(ST_SetSRID(ST_GeomFromGeoJSON(:geometry),4326)::geography)'), {'geometry':json.dumps({'type':'LineString','coordinates':paths[variant][i:i+2]})}).scalar_one() for i in range(5)]
        distances = [round(length) for length in lengths]
        distances[-1] += round(sum(lengths)) - sum(distances)
        route = {'id':route_id, 'versionId':version, 'name':'Тест: через ' + ('фонари' if variant == 0 else 'ограду'), 'originLabel':'Сквер фонарей (тест)', 'destinationId':'b', 'distanceM':sum(distances), 'durationMin':5, 'checkedAt':'2026-01-01', 'validUntil':valid, 'isTest':True, 'warnings':['Тестовые данные. Не использовать для навигации.'], 'entrance':'Тестовый главный вход', 'reason':None}
        conn.execute(text('INSERT INTO routes VALUES (:id,:version,:destination,:status,:valid,true,CAST(:data AS jsonb)) ON CONFLICT (id) DO UPDATE SET data=EXCLUDED.data WHERE routes.is_test AND routes.version_id=EXCLUDED.version_id'), {'id':route_id,'version':version,'destination':'b','status':status,'valid':valid,'data':json.dumps(route, ensure_ascii=False)})
        for i, (landmark, short, standard, detailed) in enumerate(examples):
            step = {'id':f'{route_id}-step-{i+1}', 'short':short, 'standard':standard, 'detailed':detailed, 'landmark':landmark, 'distanceM':distances[i], 'warnings':['Наличие препятствий неизвестно'] if i == 3 else [], 'requiresConfirmation':i == 2}
            coords = paths[variant][i:i+2]
            conn.execute(text('''INSERT INTO segments (id,version_id,position,data,geometry) VALUES (:id,:version,:position,CAST(:data AS jsonb),ST_SetSRID(ST_GeomFromGeoJSON(:geometry),4326)) ON CONFLICT (id) DO UPDATE SET data=EXCLUDED.data, geometry=EXCLUDED.geometry WHERE segments.version_id=EXCLUDED.version_id AND EXISTS (SELECT 1 FROM routes WHERE version_id=segments.version_id AND is_test)'''), {'id':step['id'],'version':version,'position':i,'data':json.dumps(step, ensure_ascii=False),'geometry':json.dumps({'type':'LineString','coordinates':coords})})
print('Synthetic catalog loaded; reports preserved.')
