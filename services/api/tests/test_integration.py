import os
import httpx

BASE = os.environ.get('TEST_API_URL', 'http://localhost:18462/api/v1')
TOKEN = 'a' * 64
HEADERS = {'Authorization': f'Bearer {TOKEN}', 'Idempotency-Key': 'integration-test-1'}

def test_catalog_and_receipt():
    with httpx.Client(base_url=BASE, timeout=10) as c:
        assert c.get('/health/ready').status_code == 200
        places = c.get('/places').json()
        assert len(places) >= 3
        routes = c.get('/routes').json()
        assert len(routes) == 2
        assert all(r['isTest'] and len(r['steps']) for r in routes)
        assert all(r['distanceM'] == sum(s['distanceM'] for s in r['steps']) for r in routes)
        assert [r['distanceM'] for r in routes] == [84, 89]
        route = routes[0]
        assert c.get('/routes/' + route['id']).json() == route
        assert c.get('/routes/draft').status_code == 404
        assert c.get('/routes/expired').status_code == 404
        assert c.get('/routes/reverse').status_code == 404
        step = route['steps'][0]
        assert step['geometry']['type'] == 'LineString'
        assert step['geometry']['coordinates'][0] == [37.62, 55.75]
        payload = {'versionId': route['versionId'], 'segmentId': step['id'], 'kind': 'barrier', 'category': 'obstacle'}
        response = c.post('/reports', json=payload, headers=HEADERS)
        assert response.status_code == 201, response.text
        receipt = response.json()
        assert receipt['status'] == 'pending'
        assert c.post('/reports', json=payload, headers=HEADERS).json()['id'] == receipt['id']
        assert c.post('/reports', json={**payload, 'text': 'different'}, headers=HEADERS).status_code == 409
        assert c.get('/reports/' + receipt['id'], headers={'Authorization': f'Bearer {TOKEN}'}).json()['id'] == receipt['id']
        assert c.get('/reports/' + receipt['id'], headers={'Authorization': 'Bearer ' + 'b'*64}).status_code == 404
        assert c.get('/reports/' + receipt['id']).status_code == 401
        assert c.post('/reports', json={**payload, 'segmentId': 'wrong'}, headers={**HEADERS, 'Idempotency-Key':'bad-segment'}).status_code == 422
        assert c.post('/reports', json={'versionId':route['versionId'], 'segmentId':step['id'], 'kind':'barrier'}, headers={**HEADERS, 'Idempotency-Key':'empty'}).status_code == 422



def test_confirmed_report():
    with httpx.Client(base_url=BASE, timeout=10) as c:
        route = c.get('/routes').json()[0]
        response = c.post('/reports', json={'versionId':route['versionId'], 'segmentId':route['steps'][0]['id'], 'kind':'confirmed'}, headers={'Authorization':'Bearer ' + 'c'*64, 'Idempotency-Key':'confirmed-integration'})
        assert response.status_code == 201
        assert response.json()['status'] == 'pending'
