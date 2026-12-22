def test_health(client):
    response = client.get('/api/health')
    assert response.status_code == 200
    assert response.json() == {'status': 'ok'}


def test_unknown_path_uses_error_format(client):
    response = client.get('/api/unknown')
    assert response.status_code == 404
    assert response.json()['error']['code'] == 'NOT_FOUND'
