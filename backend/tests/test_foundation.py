import pytest
from pydantic import BaseModel, Field, ValidationError



class ItemIn(BaseModel):
    name: str = Field(min_length=1)
    quantity: int = Field(ge=0)


def test_validation_error_uses_common_format_with_fields(app, client):
    @app.post('/api/_test/items')
    def create_item(item: ItemIn):
        return item

    response = client.post('/api/_test/items', json={'name': '', 'quantity': -1})
    assert response.status_code == 422
    error = response.json()['error']
    assert error['code'] == 'VALIDATION_ERROR'
    assert error['message']
    assert {f['field'] for f in error['fields']} == {'name', 'quantity'}
    assert 'detail' not in response.json()

    missing = client.post('/api/_test/items', json={}).json()['error']['fields']
    assert {(f['field'], f['type']) for f in missing} == {('name', 'missing'), ('quantity', 'missing')}


def test_quantity_accepts_zero_and_rejects_negative_values():
    assert ItemIn(name='sample', quantity=0).quantity == 0
    with pytest.raises(ValidationError):
        ItemIn(name='sample', quantity=-1)
